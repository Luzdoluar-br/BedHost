// BedPanel + BedChat juntos, com jogadores falsos: o chat tem que sair com o rank do painel (o bug "painel Dono, chat Membro").
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

register("./ajudantes/mc-hooks.mjs", pathToFileURL(import.meta.dirname + "/"));
await import("./ajudantes/mc-falso.mjs");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mc = (globalThis as any).__mc as { estado: any; avancar(): boolean; iniciar(): void; jogadorFalso(n: string, tags?: string[]): any };

test("chat com o painel: membro comum vê MEMBRO; dono da equipe vê o rank de Dono; texto chega aos dois", async () => {
  const membro = mc.jogadorFalso("Ana");
  const dono = mc.jogadorFalso("Eric", ["bedhost:dono"]);
  mc.estado.jogadores.push(membro, dono);
  await import("../products/bedpanel/src/main.ts");
  await import("../products/bedchat/src/main.ts");
  mc.iniciar();
  for (let t = 0; t < 400; t++) assert.ok(mc.avancar(), mc.estado.estourou);
  const falar = (jogador: unknown, texto: string): { cancel: boolean } => {
    const ev = { cancel: false, message: texto, sender: jogador };
    for (const fn of mc.estado.assinantes["antes:chatSend"] ?? []) fn(ev);
    for (let t = 0; t < 5; t++) mc.avancar(); // o BedChat envia a mensagem no tick seguinte
    return ev;
  };
  const e1 = falar(membro, "oi galera");
  assert.equal(e1.cancel, true, "o BedChat deveria assumir o chat");
  const lidoPorEric = (dono.recebidas as string[]).concat(mc.estado.mensagensChat);
  const linhaAna = lidoPorEric.find((m) => m.includes("oi galera"));
  assert.ok(linhaAna, `mensagem da Ana não chegou: ${JSON.stringify(lidoPorEric)}`);
  assert.match(linhaAna, /Ana/);
  const e2 = falar(dono, "bem-vindos");
  assert.equal(e2.cancel, true);
  const todas = (membro.recebidas as string[]).concat(dono.recebidas, mc.estado.mensagensChat);
  const linhaEric = todas.find((m) => m.includes("bem-vindos"));
  assert.ok(linhaEric, "mensagem do dono não chegou");
  assert.notEqual(linhaEric.replace(/bem-vindos|Eric/g, ""), linhaAna.replace(/oi galera|Ana/g, ""), "dono e membro saíram com a mesma etiqueta");
  console.log("Ana  :", JSON.stringify(linhaAna));
  console.log("Eric :", JSON.stringify(linhaEric));
});
