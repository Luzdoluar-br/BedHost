import { gravar, ler, type KV } from "./armazenamento.ts";
import { normalizar, sanitizar } from "./texto.ts";

export type Dimensao = "overworld" | "nether" | "the_end";

export interface Warp {
  nome: string;
  x: number;
  y: number;
  z: number;
  dim: Dimensao;
}

const CHAVE = "bp:w";
const VERSAO = 1;
export const MAXIMO_WARPS = 60;
const RE_NOME = /^[\p{L}\p{N}][\p{L}\p{N} _-]{1,23}$/u;
const DIMENSOES = new Set<string>(["overworld", "nether", "the_end"]);

/** "minecraft:the_nether" -> "nether". Devolve undefined para dimensões desconhecidas. */
export function dimensaoDeId(id: string): Dimensao | undefined {
  const curto = id.replace(/^minecraft:/, "");
  if (curto === "overworld") return "overworld";
  if (curto === "nether" || curto === "the_nether") return "nether";
  if (curto === "the_end" || curto === "end") return "the_end";
  return undefined;
}

export const IDS_DIMENSAO: Record<Dimensao, string> = { overworld: "overworld", nether: "nether", the_end: "the_end" };
export const ROTULO_DIMENSAO: Record<Dimensao, string> = { overworld: "Mundo comum", nether: "Nether", the_end: "End" };

export function listar(kv: KV): Warp[] {
  const lista = ler<unknown>(kv, CHAVE, VERSAO, () => []);
  if (!Array.isArray(lista)) return [];
  return (lista as Warp[])
    .filter((w) => w && typeof w.nome === "string" && [w.x, w.y, w.z].every(Number.isFinite) && DIMENSOES.has(w.dim))
    .sort((a, b) => a.nome.localeCompare(b.nome));
}

export type ResultadoWarp = { ok: true } | { ok: false; erro: string };

export function criar(kv: KV, nome: string, x: number, y: number, z: number, dim: Dimensao): ResultadoWarp {
  const limpo = sanitizar(nome, 24);
  if (!RE_NOME.test(limpo)) return { ok: false, erro: "O nome precisa ter de 2 a 24 letras, números, espaço, - ou _." };
  const lista = listar(kv);
  if (lista.length >= MAXIMO_WARPS) return { ok: false, erro: `Limite de ${MAXIMO_WARPS} warps atingido. Apague alguma antes.` };
  if (lista.some((w) => normalizar(w.nome) === normalizar(limpo))) return { ok: false, erro: "Já existe uma warp com esse nome." };
  if (![x, y, z].every(Number.isFinite)) return { ok: false, erro: "Posição inválida." };
  lista.push({ nome: limpo, x: Math.floor(x) + 0.5, y: Math.floor(y), z: Math.floor(z) + 0.5, dim });
  return gravar(kv, CHAVE, VERSAO, lista) ? { ok: true } : { ok: false, erro: "Não coube no armazenamento." };
}

export function remover(kv: KV, nome: string): boolean {
  const lista = listar(kv);
  const resto = lista.filter((w) => w.nome !== nome);
  if (resto.length === lista.length) return false;
  return gravar(kv, CHAVE, VERSAO, resto);
}
