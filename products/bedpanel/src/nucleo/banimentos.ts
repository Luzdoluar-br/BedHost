import { gravar, ler, type KV } from "./armazenamento.ts";
import { sanitizar } from "./texto.ts";

export interface Banimento {
  /** ID do jogador no Minecraft (não muda se ele trocar de nome). */
  id: string;
  nome: string;
  motivo: string;
  /** Nome de quem baniu. */
  por: string;
  /** Quando (ms). */
  quando: number;
  /** Até quando (ms); 0 = permanente. */
  ate: number;
}

const PREFIXO = "bp:b:";
const VERSAO = 1;
const RE_ID = /^[-\w]{1,40}$/;

export function idValido(id: string): boolean {
  return RE_ID.test(id);
}

function chave(id: string): string {
  return PREFIXO + id;
}

function sanear(b: Banimento): Banimento {
  return { id: b.id, nome: sanitizar(b.nome, 32), motivo: sanitizar(b.motivo, 120) || "Sem motivo informado", por: sanitizar(b.por, 32), quando: Math.floor(b.quando), ate: Math.max(0, Math.floor(b.ate)) };
}

/** Grava o banimento. Devolve false se o ID for inválido ou não coube. */
export function banir(kv: KV, ban: Banimento): boolean {
  if (!idValido(ban.id)) return false;
  return gravar(kv, chave(ban.id), VERSAO, sanear(ban));
}

export function desbanir(kv: KV, id: string): boolean {
  if (!idValido(id) || kv.get(chave(id)) === undefined) return false;
  kv.delete(chave(id));
  return true;
}

/** Banimento ativo do jogador, ou undefined. Um banimento vencido é removido na hora. */
export function consultar(kv: KV, id: string, agora: number): Banimento | undefined {
  if (!idValido(id)) return undefined;
  const b = ler<Banimento | undefined>(kv, chave(id), VERSAO, () => undefined);
  if (!b || typeof b.id !== "string") return undefined;
  if (b.ate !== 0 && b.ate <= agora) {
    kv.delete(chave(id));
    return undefined;
  }
  return b;
}

/** Todos os banimentos ativos, do mais recente para o mais antigo. */
export function listarAtivos(kv: KV, agora: number): Banimento[] {
  const saida: Banimento[] = [];
  for (const k of kv.chaves(PREFIXO)) {
    const b = consultar(kv, k.slice(PREFIXO.length), agora);
    if (b) saida.push(b);
  }
  return saida.sort((a, b) => b.quando - a.quando);
}
