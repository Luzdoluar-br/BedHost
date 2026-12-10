import { LIMITE_VALOR, gravar, ler, type KV } from "./armazenamento.ts";
import { sanitizar } from "./texto.ts";

/** Uma ação da equipe: quem fez, o quê, em quem. O registro nunca guarda senha, token nem texto livre sem limite. */
export interface EntradaAuditoria {
  /** Quando (ms, relógio do servidor). */
  t: number;
  /** Nome de quem fez. */
  ator: string;
  /** ID de quem fez. */
  aid: string;
  /** Identificador da ação, ex.: "mod.banir". */
  acao: string;
  /** Nome do alvo, se houver. */
  alvo?: string;
  /** Detalhe curto (motivo, valor novo...). */
  det?: string;
}

const CHAVE = "bp:a";
const VERSAO = 1;

function limpar(e: EntradaAuditoria): EntradaAuditoria {
  const saida: EntradaAuditoria = { t: Math.floor(e.t), ator: sanitizar(e.ator, 32), aid: sanitizar(e.aid, 40), acao: sanitizar(e.acao, 40) };
  if (e.alvo) saida.alvo = sanitizar(e.alvo, 32);
  if (e.det) saida.det = sanitizar(e.det, 90);
  return saida;
}

function lerLista(kv: KV): EntradaAuditoria[] {
  const lista = ler<unknown>(kv, CHAVE, VERSAO, () => []);
  return Array.isArray(lista) ? (lista as EntradaAuditoria[]).filter((e) => e && typeof e.t === "number" && typeof e.acao === "string") : [];
}

/** Acrescenta uma entrada e descarta as mais antigas além do máximo ou do que cabe no armazenamento. */
export function registrar(kv: KV, entrada: EntradaAuditoria, maximo: number): void {
  const lista = lerLista(kv);
  lista.push(limpar(entrada));
  while (lista.length > Math.max(1, maximo)) lista.shift();
  while (lista.length > 1 && JSON.stringify({ v: VERSAO, d: lista }).length > LIMITE_VALOR) lista.shift();
  gravar(kv, CHAVE, VERSAO, lista);
}

/** Entradas da mais nova para a mais antiga, em páginas (a primeira página é a 0). */
export function listar(kv: KV, pagina: number, tamanho: number): { itens: EntradaAuditoria[]; total: number; paginas: number } {
  const todas = lerLista(kv).reverse();
  const paginas = Math.max(1, Math.ceil(todas.length / tamanho));
  const p = Math.min(Math.max(0, pagina), paginas - 1);
  return { itens: todas.slice(p * tamanho, (p + 1) * tamanho), total: todas.length, paginas };
}

export function total(kv: KV): number {
  return lerLista(kv).length;
}
