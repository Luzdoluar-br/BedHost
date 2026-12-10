import type { KV } from "./armazenamento.ts";
import { certo, falha, idLivre, inteiro, lerLista, lerObjeto, salvarLista, salvarObjeto, slug, type Resultado } from "./comum.ts";
import { idValido } from "./banimentos.ts";
import { normalizar, sanitizar } from "./texto.ts";

export interface ItemKit {
  /** Identificador do item, ex.: "minecraft:bread". */
  t: string;
  q: number;
}
export interface Kit {
  id: string;
  nome: string;
  itens: ItemKit[];
  /** Espera entre resgates, em segundos (0 = sem espera). */
  espera: number;
  /** Rank mínimo (id) para resgatar, ou null. */
  rank: string | null;
  /** Preço em Zaps (0 = grátis). */
  preco: number;
  /** Só pode ser resgatado uma vez por jogador. */
  unico: boolean;
}

export const MAX_KITS = 40;
export const MAX_ITENS_KIT = 27;
const CHAVE = "bp:k";
const P_RESGATE = "bp:kr:";
const CHAVE_HIST = "bp:kh";
const RE_ITEM = /^[a-z0-9_]+:[a-z0-9_./]+$/;

const kitValido = (x: unknown): x is Kit => {
  if (typeof x !== "object" || x === null) return false;
  const k = x as Kit;
  return typeof k.id === "string" && typeof k.nome === "string" && Array.isArray(k.itens) && typeof k.espera === "number" && typeof k.preco === "number";
};

export const listar = (kv: KV): Kit[] => lerLista(kv, CHAVE, kitValido);
export const obter = (kv: KV, id: string): Kit | undefined => listar(kv).find((k) => k.id === id);

export interface DadosKit {
  nome: string;
  itens: ItemKit[];
  espera: number;
  rank: string | null;
  preco: number;
  unico: boolean;
}

function limpar(d: DadosKit): Resultado<DadosKit> {
  const nome = sanitizar(d.nome, 24);
  if (nome.length < 2) return falha("O nome precisa ter pelo menos 2 letras.");
  const itens: ItemKit[] = [];
  for (const i of d.itens) {
    if (!RE_ITEM.test(i.t)) return falha(`Item inválido: ${i.t}`);
    if (!Number.isInteger(i.q) || i.q < 1 || i.q > 64) return falha("Cada item precisa ter quantidade de 1 a 64.");
    itens.push({ t: i.t, q: i.q });
  }
  if (itens.length === 0) return falha("O kit precisa ter pelo menos um item.");
  if (itens.length > MAX_ITENS_KIT) return falha(`O kit pode ter no máximo ${MAX_ITENS_KIT} itens.`);
  return certo({ nome, itens, espera: inteiro(d.espera, 0, 365 * 86400, 0), rank: d.rank, preco: inteiro(d.preco, 0, 1_000_000_000, 0), unico: d.unico === true });
}

export function criar(kv: KV, dados: DadosKit): Resultado<Kit> {
  const d = limpar(dados);
  if (!d.ok) return d;
  const lista = listar(kv);
  if (lista.length >= MAX_KITS) return falha(`O limite é de ${MAX_KITS} kits.`);
  if (lista.some((k) => normalizar(k.nome) === normalizar(d.valor.nome))) return falha("Já existe um kit com esse nome.");
  const kit: Kit = { id: idLivre(lista.map((k) => k.id), slug(d.valor.nome)), ...d.valor };
  lista.push(kit);
  return salvarLista(kv, CHAVE, lista, MAX_KITS) ? certo(kit) : falha("Não consegui gravar.");
}

export function editar(kv: KV, id: string, dados: DadosKit): Resultado<Kit> {
  const d = limpar(dados);
  if (!d.ok) return d;
  const lista = listar(kv);
  const k = lista.find((x) => x.id === id);
  if (!k) return falha("Esse kit não existe mais.");
  if (lista.some((x) => x.id !== id && normalizar(x.nome) === normalizar(d.valor.nome))) return falha("Já existe um kit com esse nome.");
  Object.assign(k, d.valor);
  return salvarLista(kv, CHAVE, lista, MAX_KITS) ? certo(k) : falha("Não consegui gravar.");
}

export function excluir(kv: KV, id: string): Resultado {
  const lista = listar(kv);
  if (!lista.some((k) => k.id === id)) return falha("Esse kit não existe mais.");
  return salvarLista(kv, CHAVE, lista.filter((k) => k.id !== id), MAX_KITS) ? certo(undefined) : falha("Não consegui gravar.");
}

const resgates = (kv: KV, jogador: string): Record<string, number> => lerObjeto(kv, P_RESGATE + jogador, () => ({}));

export type Checagem = { ok: true } | { ok: false; motivo: string; restante?: number };

/** Confere espera, "uma vez só" e rank. `rankOk` diz se o jogador tem o rank mínimo (a camada do jogo calcula). */
export function verificar(kv: KV, kit: Kit, jogador: string, agora: number, rankOk: boolean): Checagem {
  if (!idValido(jogador)) return { ok: false, motivo: "Jogador inválido." };
  if (!rankOk) return { ok: false, motivo: "Seu rank ainda não libera esse kit." };
  const ultimo = resgates(kv, jogador)[kit.id];
  if (ultimo !== undefined) {
    if (kit.unico) return { ok: false, motivo: "Esse kit só pode ser resgatado uma vez." };
    const restante = Math.ceil(ultimo + kit.espera * 1000 - agora);
    if (kit.espera > 0 && restante > 0) return { ok: false, motivo: "Esse kit ainda está em espera.", restante };
  }
  return { ok: true };
}

export function registrarResgate(kv: KV, kit: Kit, jogador: string, nomeJogador: string, agora: number): void {
  const r = resgates(kv, jogador);
  r[kit.id] = agora;
  salvarObjeto(kv, P_RESGATE + jogador, r);
  const h = lerLista<{ t: number; j: string; k: string }>(kv, CHAVE_HIST, (x): x is { t: number; j: string; k: string } => typeof x === "object" && x !== null && typeof (x as { t: number }).t === "number");
  h.push({ t: agora, j: sanitizar(nomeJogador, 32), k: kit.nome });
  salvarLista(kv, CHAVE_HIST, h, 50);
}

export const historicoResgates = (kv: KV, limite = 15): { t: number; j: string; k: string }[] =>
  lerLista<{ t: number; j: string; k: string }>(kv, CHAVE_HIST, (x): x is { t: number; j: string; k: string } => typeof x === "object" && x !== null && typeof (x as { t: number }).t === "number").reverse().slice(0, limite);
