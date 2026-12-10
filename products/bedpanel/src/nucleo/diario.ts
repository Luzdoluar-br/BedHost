import type { KV } from "./armazenamento.ts";
import { certo, falha, inteiro, lerObjeto, numeroDoDia, salvarObjeto, type Resultado } from "./comum.ts";
import { idValido } from "./banimentos.ts";

export interface ConfigDiario {
  ativo: boolean;
  /** Prêmio em Zaps de cada dia da sequência (1 a 14 dias). */
  premios: number[];
  /** Kit extra dado ao completar a sequência inteira (id) ou null. */
  kitFinal: string | null;
}
export const configDiarioPadrao = (): ConfigDiario => ({ ativo: true, premios: [10, 15, 20, 25, 30, 40, 100], kitFinal: null });

interface Estado {
  /** Número do dia do último resgate. */
  ult: number;
  /** Dia atual da sequência (1..N) do último resgate. */
  seq: number;
}

const CHAVE_CFG = "bp:dc";
const P_ESTADO = "bp:dj:";

export function lerConfigDiario(kv: KV): ConfigDiario {
  const c = lerObjeto(kv, CHAVE_CFG, configDiarioPadrao);
  const premios = Array.isArray(c.premios) ? c.premios.map((n) => inteiro(n, 1, 1_000_000, 1)).slice(0, 14) : [];
  return { ativo: c.ativo !== false, premios: premios.length ? premios : configDiarioPadrao().premios, kitFinal: typeof c.kitFinal === "string" ? c.kitFinal : null };
}

export function gravarConfigDiario(kv: KV, c: ConfigDiario): Resultado {
  if (c.premios.length < 1 || c.premios.length > 14 || c.premios.some((n) => !Number.isInteger(n) || n < 1 || n > 1_000_000)) return falha("Use de 1 a 14 prêmios, cada um de 1 a 1.000.000.");
  return salvarObjeto(kv, CHAVE_CFG, c) ? certo(undefined) : falha("Não consegui gravar.");
}

export interface SituacaoDiario {
  /** Já pegou hoje. */
  jaPegou: boolean;
  /** Dia da sequência que vale agora (1..N). */
  dia: number;
  /** Quantos dias seguidos já pegou (antes de hoje). */
  sequencia: number;
}

export function situacao(kv: KV, jogador: string, agora: number): SituacaoDiario {
  const cfg = lerConfigDiario(kv);
  const n = cfg.premios.length;
  const e = idValido(jogador) ? lerObjeto<Estado>(kv, P_ESTADO + jogador, () => ({ ult: -1, seq: 0 })) : { ult: -1, seq: 0 };
  const hoje = numeroDoDia(agora);
  if (e.ult === hoje) return { jaPegou: true, dia: e.seq, sequencia: e.seq };
  const seguiu = e.ult === hoje - 1;
  const base = seguiu ? e.seq : 0;
  return { jaPegou: false, dia: (base % n) + 1, sequencia: base };
}

export interface ResultadoDiario {
  dia: number;
  premio: number;
  completou: boolean;
  kitFinal: string | null;
}

export function resgatar(kv: KV, jogador: string, agora: number): Resultado<ResultadoDiario> {
  const cfg = lerConfigDiario(kv);
  if (!cfg.ativo) return falha("A recompensa diária está desligada.");
  if (!idValido(jogador)) return falha("Jogador inválido.");
  const s = situacao(kv, jogador, agora);
  if (s.jaPegou) return falha("Você já pegou a recompensa de hoje. Volte amanhã!");
  salvarObjeto(kv, P_ESTADO + jogador, { ult: numeroDoDia(agora), seq: s.dia } satisfies Estado);
  const completou = s.dia === cfg.premios.length;
  return certo({ dia: s.dia, premio: cfg.premios[s.dia - 1] as number, completou, kitFinal: completou ? cfg.kitFinal : null });
}
