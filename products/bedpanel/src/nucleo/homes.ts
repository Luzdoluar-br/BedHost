import type { KV } from "./armazenamento.ts";
import { certo, falha, lerLista, salvarLista, type Resultado } from "./comum.ts";
import { idValido } from "./banimentos.ts";
import { normalizar } from "./texto.ts";
import { dimensaoDeId, type Dimensao } from "./warps.ts";

export interface Home {
  nome: string;
  x: number;
  y: number;
  z: number;
  dim: Dimensao;
}
const P = "bp:hm:";
const RE_NOME = /^[\p{L}\p{N}][\p{L}\p{N} _-]{0,15}$/u;
const valido = (x: unknown): x is Home => typeof x === "object" && x !== null && typeof (x as Home).nome === "string" && typeof (x as Home).x === "number" && dimensaoDeId((x as Home).dim) !== undefined;

export const listar = (kv: KV, jogador: string): Home[] => (idValido(jogador) ? lerLista(kv, P + jogador, valido) : []);

export function definir(kv: KV, jogador: string, h: Home, maximo: number): Resultado {
  if (!idValido(jogador)) return falha("Jogador inválido.");
  const nome = h.nome.trim();
  if (!RE_NOME.test(nome)) return falha("Nome inválido: use de 1 a 16 letras, números, espaço, - ou _.");
  if (![h.x, h.y, h.z].every((n) => Number.isFinite(n))) return falha("Posição inválida.");
  const l = listar(kv, jogador);
  const i = l.findIndex((x) => normalizar(x.nome) === normalizar(nome));
  const novo: Home = { nome, x: Math.floor(h.x) + 0.5, y: Math.floor(h.y), z: Math.floor(h.z) + 0.5, dim: h.dim };
  if (i >= 0) l[i] = novo;
  else if (l.length >= maximo) return falha(`Você já tem ${maximo} homes. Apague uma para criar outra.`);
  else l.push(novo);
  return salvarLista(kv, P + jogador, l, 50) ? certo(undefined) : falha("Não consegui gravar.");
}

export function apagar(kv: KV, jogador: string, nome: string): Resultado {
  const l = listar(kv, jogador);
  const r = l.filter((x) => normalizar(x.nome) !== normalizar(nome));
  if (r.length === l.length) return falha("Essa home não existe.");
  return salvarLista(kv, P + jogador, r, 50) ? certo(undefined) : falha("Não consegui gravar.");
}
