import { LIMITE_VALOR, gravar, ler, type KV } from "./armazenamento.ts";
import { sanitizar } from "./texto.ts";

/** Entrada ou saída de um jogador, para o histórico de sessões. */
export interface EventoSessao {
  t: number;
  id: string;
  nome: string;
  tipo: "entrou" | "saiu";
}

export interface Recorde {
  /** Maior número de jogadores ao mesmo tempo. */
  pico: number;
  /** Quando aconteceu (ms). */
  em: number;
}

const CHAVE = "bp:s";
const CHAVE_RECORDE = "bp:r";
const VERSAO = 1;
export const MAX_SESSOES = 60;

function lerLista(kv: KV): EventoSessao[] {
  const l = ler<unknown>(kv, CHAVE, VERSAO, () => []);
  return Array.isArray(l) ? (l as EventoSessao[]).filter((e) => e && typeof e.t === "number" && (e.tipo === "entrou" || e.tipo === "saiu")) : [];
}

export function registrar(kv: KV, e: EventoSessao): void {
  const lista = lerLista(kv);
  lista.push({ t: Math.floor(e.t), id: sanitizar(e.id, 40), nome: sanitizar(e.nome, 32) || "?", tipo: e.tipo });
  while (lista.length > MAX_SESSOES) lista.shift();
  while (lista.length > 1 && JSON.stringify({ v: VERSAO, d: lista }).length > LIMITE_VALOR) lista.shift();
  gravar(kv, CHAVE, VERSAO, lista);
}

/** Do mais novo para o mais antigo. */
export function recentes(kv: KV, limite: number): EventoSessao[] {
  return lerLista(kv).reverse().slice(0, Math.max(0, limite));
}

export function recorde(kv: KV): Recorde {
  const r = ler<Recorde | undefined>(kv, CHAVE_RECORDE, VERSAO, () => undefined);
  return r && Number.isFinite(r.pico) && Number.isFinite(r.em) ? r : { pico: 0, em: 0 };
}

/** Atualiza o recorde se `online` passou do anterior. Devolve true quando bateu um novo recorde. */
export function atualizarRecorde(kv: KV, online: number, agora: number): boolean {
  const atual = recorde(kv);
  if (!Number.isFinite(online) || online <= atual.pico) return false;
  gravar(kv, CHAVE_RECORDE, VERSAO, { pico: Math.floor(online), em: Math.floor(agora) } satisfies Recorde);
  return true;
}
