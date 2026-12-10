// Carrega BedPanel + BedChat + BedBridge (+ BedNet) JUNTOS num jogo falso e confere que conversam sem travar.
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { EVENTO_HTTP_REQ, EVENTO_PERGUNTA } from "../packages/contracts/src/index.ts";

register("./ajudantes/mc-hooks.mjs", pathToFileURL(import.meta.dirname + "/"));
await import("./ajudantes/mc-falso.mjs");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mc = (globalThis as any).__mc as { estado: any; avancar(): boolean; iniciar(): void; enviar(id: string, m: string): void };

test("módulos juntos: carregam, se anunciam, não entram em laço e o BedBridge avisa que falta o BedNet", async () => {
  await import("../products/bedpanel/src/main.ts");
  await import("../products/bedchat/src/main.ts");
  await import("../products/bedbridge/src/main.ts");
  mc.iniciar();
  for (let t = 0; t < 1200; t++) assert.ok(mc.avancar(), mc.estado.estourou);
  const { modulos } = await import("../products/bedpanel/src/jogo/contexto.ts");
  const ids = modulos.listar().map((m: { id: string }) => m.id);
  assert.ok(ids.includes("bedchat"), `BedChat não foi visto pelo painel (${ids})`);
  assert.ok(ids.includes("bedbridge"), `BedBridge não foi visto pelo painel (${ids})`);
  const total = mc.estado.entregues;
  assert.ok(total < 3000, `eventos demais em 1200 ticks: ${total} ${JSON.stringify(mc.estado.porEvento)}`);
  // sem BedNet: o BedBridge não pode mandar pedido de rede
  assert.equal(mc.estado.porEvento[EVENTO_HTTP_REQ] ?? 0, 0);
});

test("módulos juntos: pergunta repetida não gera tempestade de eventos", () => {
  const antes = mc.estado.entregues;
  for (let i = 0; i < 5; i++) mc.enviar(EVENTO_PERGUNTA, "");
  for (let t = 0; t < 20; t++) assert.ok(mc.avancar(), mc.estado.estourou);
  const gasto = mc.estado.entregues - antes;
  assert.ok(gasto < 200, `5 perguntas geraram ${gasto} eventos`);
});
