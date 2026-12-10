// Teste de fumaça: BedPanel + BedChat com jogadores falsos entrando, morrendo, quebrando bloco, falando e saindo, por 3000 ticks.
// Qualquer exceção num handler (que no jogo vira "[Scripting][error]") derruba o teste.
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

register("./ajudantes/mc-hooks.mjs", pathToFileURL(import.meta.dirname + "/"));
await import("./ajudantes/mc-falso.mjs");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mc = (globalThis as any).__mc as { estado: any; avancar(): boolean; iniciar(): void; jogadorFalso(n: string, tags?: string[]): any };

test("fumaça: ciclo de vida de jogadores e comandos sem exceção", async () => {
  await import("../products/bedpanel/src/main.ts");
  await import("../products/bedchat/src/main.ts");
  mc.iniciar();
  const emitir = (nome: string, ev: unknown): void => {
    for (const fn of mc.estado.assinantes[nome] ?? []) fn(ev);
  };
  const jogadores = ["Ana", "Bia", "Caio"].map((n, i) => mc.jogadorFalso(n, i === 0 ? ["bedhost:dono"] : []));
  for (let t = 0; t < 3000; t++) {
    if (t === 10) for (const j of jogadores) { mc.estado.jogadores.push(j); emitir("playerSpawn", { player: j, initialSpawn: true }); }
    if (t === 50) for (const j of jogadores) emitir("antes:chatSend", { cancel: false, message: `oi de ${j.name}`, sender: j });
    if (t === 60) for (const j of jogadores) emitir("antes:chatSend", { cancel: false, message: `!global de ${j.name}`, sender: j });
    if (t === 70) emitir("antes:chatSend", { cancel: false, message: "$equipe só", sender: jogadores[1] });
    if (t === 80) emitir("antes:chatSend", { cancel: false, message: "+vip só", sender: jogadores[1] });
    if (t === 100) emitir("entityDie", { deadEntity: jogadores[1], damageSource: { cause: "entityAttack", damagingEntity: jogadores[2] } });
    if (t === 120) emitir("playerBreakBlock", { player: jogadores[2], block: { typeId: "minecraft:stone", location: { x: 1, y: 60, z: 1 }, dimension: { id: "minecraft:overworld" } }, brokenBlockPermutation: { type: { id: "minecraft:stone" } } });
    if (t === 130) emitir("itemUse", { source: jogadores[0], itemStack: { typeId: "minecraft:stick" } });
    if (t === 2500) { const j = jogadores[2]; mc.estado.jogadores.splice(mc.estado.jogadores.indexOf(j), 1); emitir("playerLeave", { playerId: j.id, playerName: j.name }); }
    assert.ok(mc.avancar(), mc.estado.estourou);
  }
  const ouvido = (jogadores[0].recebidas as string[]).join("\n");
  assert.ok(ouvido.length > 0, "o dono não recebeu nenhuma mensagem em 3000 ticks");
  assert.ok(!/\[Scripting\]/.test(ouvido));
  // um script event aceita pouco texto (~2 mil caracteres): nenhum evento dos módulos pode chegar perto disso
  for (const [id, n] of Object.entries(mc.estado.maiorMensagem as Record<string, number>)) assert.ok(n < 1800, `${id} chegou a ${n} caracteres`);
});
