import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_PARTES, Remontador, TAMANHO_PARTE, lerParte, partirTexto, rotaRedeValida } from "../packages/contracts/src/index.ts";

const ida = (texto: string, extra = {}): string[] => partirTexto("req-0001", texto, extra).map((p) => JSON.stringify(p));

test("rede: texto curto vira uma parte e volta igual", () => {
  const r = new Remontador();
  const [m] = ida('{"a":1}', { rota: "/mc/ack", metodo: "POST" });
  const parte = lerParte(m!)!;
  const msg = r.receber(parte, 0)!;
  assert.equal(msg.texto, '{"a":1}');
  assert.equal(msg.rota, "/mc/ack");
  assert.equal(msg.metodo, "POST");
});

test("rede: texto vazio também chega (resposta sem corpo)", () => {
  const r = new Remontador();
  const partes = ida("", { status: 204, ms: 5 });
  assert.equal(partes.length, 1);
  const msg = r.receber(lerParte(partes[0]!)!, 0)!;
  assert.equal(msg.texto, "");
  assert.equal(msg.status, 204);
});

test("rede: texto grande, fora de ordem e com repetição, remonta inteiro; cada parte cabe no limite do script event", () => {
  const texto = JSON.stringify({ itens: Array.from({ length: 300 }, (_, i) => ({ t: `mensagem "com aspas" e acentuação ${i} \\ ok` })) });
  const partes = ida(texto, { status: 200, ms: 12 });
  assert.ok(partes.length > 5);
  for (const p of partes) assert.ok(p.length < 1900, `parte com ${p.length} caracteres`);
  const r = new Remontador();
  const ordem = [...partes].reverse();
  ordem.splice(2, 0, ordem[0]!); // repetida
  let msg;
  for (const p of ordem) msg = r.receber(lerParte(p)!, 0) ?? msg;
  assert.equal(msg?.texto, texto);
  assert.equal(msg?.status, 200);
  assert.equal(r.emAndamento, 0);
});

test("rede: mensagens de ids diferentes não se misturam", () => {
  const r = new Remontador();
  const a = partirTexto("aaaa", "x".repeat(TAMANHO_PARTE * 2 + 5));
  const b = partirTexto("bbbb", "y".repeat(TAMANHO_PARTE + 1));
  const saida: Record<string, string> = {};
  for (const p of [a[0]!, b[0]!, a[1]!, b[1]!, a[2]!]) {
    const m = r.receber(p, 0);
    if (m) saida[m.id] = m.texto;
  }
  assert.equal(saida.aaaa, "x".repeat(TAMANHO_PARTE * 2 + 5));
  assert.equal(saida.bbbb, "y".repeat(TAMANHO_PARTE + 1));
});

test("rede: partes incompletas expiram e o número de mensagens abertas é limitado", () => {
  const r = new Remontador(1000, 3);
  for (let k = 0; k < 5; k++) r.receber(partirTexto(`id-${k}000`, "z".repeat(TAMANHO_PARTE * 2))[0]!, 0);
  assert.equal(r.emAndamento, 3, "passou do limite: as novas são ignoradas");
  r.limpar(5000);
  assert.equal(r.emAndamento, 0, "expiraram");
});

test("rede: partes inválidas são recusadas", () => {
  assert.equal(lerParte("não é json"), undefined);
  assert.equal(lerParte("null"), undefined);
  assert.equal(lerParte(JSON.stringify({ id: "../x", i: 0, n: 1, c: "" })), undefined, "id com caracteres proibidos");
  assert.equal(lerParte(JSON.stringify({ id: "abcd", i: 1, n: 1, c: "" })), undefined, "i fora de n");
  assert.equal(lerParte(JSON.stringify({ id: "abcd", i: 0, n: MAX_PARTES + 1, c: "" })), undefined, "partes demais");
  assert.equal(lerParte(JSON.stringify({ id: "abcd", i: 0, n: 1, c: 5 })), undefined, "conteúdo não é texto");
  assert.equal(lerParte(JSON.stringify({ id: "abcd", i: 0, n: 1, c: "x".repeat(TAMANHO_PARTE * 3) })), undefined, "parte grande demais");
  assert.ok(lerParte(JSON.stringify({ id: "abcd", i: 0, n: 1, c: "ok", status: "200", erro: "e".repeat(999) }))!.erro!.length <= 300);
});

test("rede: só as rotas da lista branca passam", () => {
  for (const r of ["/mc/saude", "/mc/eventos", "/mc/pendentes", "/mc/ack"]) assert.ok(rotaRedeValida(r));
  for (const r of ["/", "/admin", "/mc/ack/../x", "http://evil/mc/ack", "", undefined, 5]) assert.equal(rotaRedeValida(r), false);
});

import { LIMITE_DIRETO, ReceptorGrande, SUFIXO_PARTES, enviarGrande } from "../packages/contracts/src/index.ts";

function trafegar(evento: string, texto: string): { enviados: { id: string; m: string }[]; recebido?: { id: string; message: string } } {
  const enviados: { id: string; m: string }[] = [];
  const tarefas: (() => void)[] = [];
  enviarGrande((id, m) => enviados.push({ id, m }), (fn) => tarefas.push(fn), evento, texto);
  tarefas.forEach((f) => f());
  const r = new ReceptorGrande();
  let recebido;
  for (const e of [...enviados].reverse()) recebido = r.normalizar(e.id, e.m, 0) ?? recebido; // fora de ordem
  return { enviados, recebido };
}

test("mensagem grande: curta vai direta, no evento de sempre", () => {
  const { enviados, recebido } = trafegar("bedhost:ranks_tabela", '{"ranks":[]}');
  assert.equal(enviados.length, 1);
  assert.equal(enviados[0]!.id, "bedhost:ranks_tabela");
  assert.deepEqual(recebido, { id: "bedhost:ranks_tabela", message: '{"ranks":[]}' });
});

test("mensagem grande: tabela de clãs/ranks/configuração enorme é dividida, cada evento fica pequeno e volta igual ao original", () => {
  const texto = JSON.stringify({ ranks: Array.from({ length: 30 }, (_, i) => ({ id: `rank-${i}`, nome: `Rank número ${i}`, cor: "9", glyph: 3, placa: 2, prefixo: "§9[Rank]§r " })) });
  assert.ok(texto.length > LIMITE_DIRETO, `a tabela de teste precisa ser grande (${texto.length})`);
  const { enviados, recebido } = trafegar("bedhost:ranks_tabela", texto);
  assert.ok(enviados.length > 1);
  for (const e of enviados) {
    assert.equal(e.id, "bedhost:ranks_tabela" + SUFIXO_PARTES);
    assert.ok(e.m.length < 1500, `parte com ${e.m.length} caracteres`);
  }
  assert.deepEqual(recebido, { id: "bedhost:ranks_tabela", message: texto });
});

test("mensagem grande: parte inválida ou incompleta não vira evento", () => {
  const r = new ReceptorGrande();
  assert.equal(r.normalizar("bedhost:x" + SUFIXO_PARTES, "lixo", 0), undefined);
  const { enviados } = trafegar("bedhost:clas_tabela", "x".repeat(5000));
  assert.equal(r.normalizar(enviados[0]!.id, enviados[0]!.m, 0), undefined, "só a primeira parte");
});
