/** Utilidades da camada do jogo usadas por vários menus: itens, nomes, ranks mínimos e listas com páginas. */
import { EntityComponentTypes, ItemStack, world, type Player } from "@minecraft/server";
import { listar as listarRanks } from "../nucleo/ranks.ts";
import { todas } from "../nucleo/jogadores.ts";
import { formatarDuracao } from "../nucleo/texto.ts";
import { kv } from "./contexto.ts";
import { rankEfetivoDe } from "./ranks_jogo.ts";
import { menu, type Botao } from "./ui.ts";

export const POR_PAGINA = 8;

/** "minecraft:iron_sword" vira "Iron Sword" (o jogo traduz o nome real só na tela do próprio jogador). */
export function nomeBonito(typeId: string): string {
  return typeId
    .replace(/^minecraft:/, "")
    .split(/[_:]/)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

/** Nome do jogador pelo ID (online, ficha conhecida ou "?"). */
export function nomePorId(id: string): string {
  return world.getAllPlayers().find((p) => p.id === id)?.name ?? todas(kv).find((f) => f.id === id)?.nome ?? "?";
}

/** O jogador tem o rank mínimo? (a lista de ranks vai do mais alto ao mais baixo). */
export function temRankMinimo(p: Player, rankId: string | null): boolean {
  if (!rankId) return true;
  const lista = listarRanks(kv).map((r) => r.id);
  const minimo = lista.indexOf(rankId);
  if (minimo < 0) return true; // rank apagado: não trava o kit
  const meu = lista.indexOf(rankEfetivoDe(p).id);
  return meu >= 0 && meu <= minimo;
}

/** Entrega itens no inventário (respeitando o tamanho de pilha de cada item); o que não couber cai aos pés do jogador. Devolve quantos itens (tipos) não puderam ser criados. */
export function darItens(p: Player, itens: readonly { t: string; q: number }[]): number {
  let invalidos = 0;
  const inv = p.getComponent(EntityComponentTypes.Inventory)?.container;
  for (const i of itens) {
    // cada item tem o seu tamanho de pilha (espada = 1, pérola = 16, pão = 64): `new ItemStack(id, 64)` de uma espada lança erro
    let maximo: number;
    try {
      maximo = Math.max(1, new ItemStack(i.t, 1).maxAmount);
    } catch {
      invalidos++;
      continue;
    }
    for (let resto = i.q; resto > 0; resto -= maximo) {
      const sobra = inv?.addItem(new ItemStack(i.t, Math.min(maximo, resto)));
      if (sobra) p.dimension.spawnItem(sobra, p.location);
    }
  }
  return invalidos;
}

/** Copia o inventário do jogador como lista de itens (junta pilhas iguais; máx. `limite` tipos). */
export function lerInventario(p: Player, limite: number): { t: string; q: number }[] {
  const inv = p.getComponent(EntityComponentTypes.Inventory)?.container;
  const soma = new Map<string, { q: number; max: number }>();
  if (inv) {
    for (let i = 0; i < inv.size; i++) {
      const it = inv.getItem(i);
      if (it) soma.set(it.typeId, { q: (soma.get(it.typeId)?.q ?? 0) + it.amount, max: Math.max(1, Math.min(64, it.maxAmount)) });
    }
  }
  const saida: { t: string; q: number }[] = [];
  for (const [t, { q, max }] of soma) {
    for (let resto = q; resto > 0 && saida.length < limite; resto -= max) saida.push({ t, q: Math.min(max, resto) });
  }
  return saida.slice(0, limite);
}

export const resumoItens = (itens: readonly { t: string; q: number }[]): string => itens.map((i) => `${i.q}× ${nomeBonito(i.t)}`).join(", ") || "—";

export const espera = (segundos: number): string => formatarDuracao(Math.max(1, Math.ceil(segundos)));

/** Menu com uma lista longa dividida em páginas. */
export async function listaPaginada<T>(
  p: Player,
  titulo: string,
  corpo: string,
  itens: readonly T[],
  rotulo: (i: T) => string,
  aoEscolher: (i: T) => void | Promise<void>,
  voltar: () => void | Promise<void>,
  extras: Botao[] = [],
  pagina = 0,
): Promise<void> {
  const paginas = Math.max(1, Math.ceil(itens.length / POR_PAGINA));
  const pg = Math.min(Math.max(0, pagina), paginas - 1);
  const botoes: Botao[] = [...extras];
  for (const i of itens.slice(pg * POR_PAGINA, (pg + 1) * POR_PAGINA)) botoes.push({ texto: rotulo(i), ao: () => aoEscolher(i) });
  if (pg > 0) botoes.push({ texto: "§7« Anterior", ao: () => listaPaginada(p, titulo, corpo, itens, rotulo, aoEscolher, voltar, extras, pg - 1) });
  if (pg < paginas - 1) botoes.push({ texto: "§7Próxima »", ao: () => listaPaginada(p, titulo, corpo, itens, rotulo, aoEscolher, voltar, extras, pg + 1) });
  await menu(p, paginas > 1 ? `${titulo} (${pg + 1}/${paginas})` : titulo, corpo, botoes, voltar);
}

/** Procura um jogador (online ou já conhecido) pelo nome digitado. */
export function acharJogador(nome: string): { id: string; nome: string } | undefined {
  const alvo = nome.trim().toLowerCase();
  if (!alvo) return undefined;
  const on = world.getAllPlayers().find((p) => p.name.toLowerCase() === alvo);
  if (on) return { id: on.id, nome: on.name };
  const f = todas(kv).find((x) => x.nome.toLowerCase() === alvo);
  return f ? { id: f.id, nome: f.nome } : undefined;
}

export const num = (v: unknown, padrao = 0): number => {
  const n = Number(String(v ?? "").replace(",", ".").trim());
  return Number.isFinite(n) ? Math.floor(n) : padrao;
};
