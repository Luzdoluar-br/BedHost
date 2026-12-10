// Cadeia completa: BedPanel + BedChat + BedBridge + BedNet no jogo falso, com um serviço HTTP falso do outro lado.
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { EVENTO_CHAT_MSG, EVENTO_ENTREGA_OK } from "../packages/contracts/src/index.ts";

register("./ajudantes/mc-hooks.mjs", pathToFileURL(import.meta.dirname + "/"));
await import("./ajudantes/mc-falso.mjs");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mc = (globalThis as any).__mc as { estado: any; avancar(): boolean; iniciar(): void; enviar(id: string, m: string): void };
const e = mc.estado;

const textoLongo = "palavra ".repeat(30).trim(); // 239 caracteres (o jogo limita a 256) + JSON do serviço > 600: obriga a dividir a resposta em partes
let pendentes = {
  discord: true,
  mensagens: [{ id: "msg-1", autor: "Ana", texto: textoLongo }],
  entregas: [{ id: "pay-0001", jogador: "Steve", produto: "vip-30-dias" }],
};
const acks: string[][] = [];
const eventosRecebidos: unknown[] = [];

test("cadeia completa: Discord → BedNet → BedBridge → chat/painel e jogo → BedBridge → BedNet → serviço", async () => {
  e.config = { bridge_url: "https://servico.exemplo", bridge_auth: "Bearer segredo-de-teste" };
  e.servidor = (req: { uri: string; method: string; body: string }) => {
    if (req.uri.endsWith("/mc/pendentes")) return { status: 200, body: JSON.stringify(pendentes) };
    if (req.uri.endsWith("/mc/ack")) {
      const ids = (JSON.parse(req.body) as { ids: string[] }).ids;
      acks.push(ids);
      pendentes = { ...pendentes, mensagens: pendentes.mensagens.filter((m) => !ids.includes(m.id)), entregas: pendentes.entregas.filter((x) => !ids.includes(x.id)) };
      return { status: 200, body: "{}" };
    }
    if (req.uri.endsWith("/mc/eventos")) {
      eventosRecebidos.push(JSON.parse(req.body));
      return { status: 200, body: "{}" };
    }
    return { status: 404, body: "" };
  };
  await import("../products/bedpanel/src/main.ts");
  await import("../products/bedchat/src/main.ts");
  await import("../products/bedbridge/src/main.ts");
  await import("../products/bednet/src/main.ts");
  mc.iniciar();
  mc.enviar(EVENTO_CHAT_MSG, JSON.stringify({ jogador: "Steve", rank: "Membro", texto: "oi pessoal", canal: "global" }));
  for (let t = 0; t < 1500; t++) {
    assert.ok(mc.avancar(), e.estourou);
    await new Promise((r) => setImmediate(r)); // deixa as promessas (http.request) andarem
    if (acks.flat().includes("pay-0001") && eventosRecebidos.length) break;
  }
  assert.ok(e.pedidosHttp.length > 0, "o BedNet nunca chamou o serviço");
  assert.ok(e.pedidosHttp.every((p: { auth: string }) => p.auth === "Bearer segredo-de-teste"), "token não foi enviado");
  assert.ok(e.mensagensChat.some((m: string) => m.includes("Ana") && m.includes(textoLongo)), `mensagem do Discord (dividida em partes) não chegou inteira ao chat: ${JSON.stringify(e.mensagensChat.slice(-3))}`);
  assert.ok(e.porEvento[EVENTO_ENTREGA_OK] >= 1, "o painel não confirmou a entrega");
  const confirmados = acks.flat();
  assert.ok(confirmados.includes("msg-1"), "mensagem do Discord não foi confirmada");
  assert.ok(confirmados.includes("pay-0001"), "pagamento não foi confirmado ao serviço depois do painel guardar");
  const itens = (eventosRecebidos.flatMap((x) => (x as { itens: { texto: string }[] }).itens));
  assert.ok(itens.some((i) => i.texto === "oi pessoal"), "mensagem do jogo não chegou ao serviço");
});
