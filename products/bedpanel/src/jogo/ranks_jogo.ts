/** Liga os ranks ao jogo: placa de nome, tag do rank e publicação da tabela para outros módulos. */
import { system, world, type Player } from "@minecraft/server";
import { EVENTO_RANKS_TABELA, TAG_RANK, enviarGrande } from "../../../../packages/contracts/src/index.ts";
import { ID_PADRAO, nomeNaPlaca, rankEfetivo, tabelaPublica, type Rank } from "../nucleo/ranks.ts";
import { agora, config, kv, nivelDe, nivelPorId } from "./contexto.ts";

/** Rank que o jogador mostra: o escolhido, ou o que combina com o cargo da equipe, ou Membro. */
export const rankEfetivoDe = (p: Player): Rank => rankEfetivo(kv, p.id, nivelDe(p), agora());
export const rankEfetivoPorId = (id: string): Rank => rankEfetivo(kv, id, nivelPorId(id), agora());

/** Jogadores cuja placa de nome o painel mudou (para só devolver o nome original a esses). */
const marcados = new Set<string>();

export function aplicarRank(p: Player): void {
  try {
    const r = rankEfetivoDe(p);
    const c = config();
    // tag do rank: outros módulos leem por aqui; sem rank escolhido não há tag
    for (const t of p.getTags()) if (t.startsWith(TAG_RANK) && t !== TAG_RANK + r.id) p.removeTag(t);
    if (r.id !== ID_PADRAO && !p.hasTag(TAG_RANK + r.id)) p.addTag(TAG_RANK + r.id);
    if (c.nomeComRank) {
      p.nameTag = nomeNaPlaca(r, p.name, c.glyphs);
      marcados.add(p.id);
    } else if (marcados.has(p.id)) {
      p.nameTag = p.name;
      marcados.delete(p.id);
    }
  } catch (e) {
    console.warn(`[BedPanel] rank de ${p.name}: ${e}`);
  }
}

export function publicarTabela(): void {
  enviarGrande((i, m) => system.sendScriptEvent(i, m), (fn, k) => void system.runTimeout(fn, k), EVENTO_RANKS_TABELA, JSON.stringify(tabelaPublica(kv, config().glyphs)));
}

/** Depois de mexer em rank, configuração ou atribuição: atualiza todo mundo que está online e avisa outros módulos. */
export function reaplicarTodos(): void {
  for (const p of world.getAllPlayers()) aplicarRank(p);
  publicarTabela();
}
