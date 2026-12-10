import { gravar, ler, type KV } from "./armazenamento.ts";
import { idValido } from "./banimentos.ts";
import { certo, falha, inteiro, lerLista, lerObjeto, salvarLista, salvarObjeto, type Resultado } from "./comum.ts";
import { sanitizar } from "./texto.ts";

/** Moeda oficial da BedHost. O nome vem só daqui: nenhum outro módulo escreve "Zap" à mão. */
export const MOEDA = { id: "zap", singular: "Zap", plural: "Zaps" } as const;
export const MAX_SALDO = 1_000_000_000_000;

export const formatarZap = (n: number): string => {
  const v = Math.trunc(n);
  return `${v.toLocaleString("pt-BR")} ${Math.abs(v) === 1 ? MOEDA.singular : MOEDA.plural}`;
};

export interface ConfigZap {
  transferencias: boolean;
  /** Taxa cobrada de quem envia, em % (0 a 50). */
  taxa: number;
  maxTransferencia: number;
  saldoInicial: number;
}
export const configZapPadrao = (): ConfigZap => ({ transferencias: true, taxa: 0, maxTransferencia: 100000, saldoInicial: 0 });

const P_SALDO = "bp:z:";
const P_TRANS = "bp:zt:";
const CHAVE_CFG = "bp:zc";
const CHAVE_LOG = "bp:zl";
const CHAVE_DIARIO = "bp:zj";

export interface Transacao {
  t: number;
  /** Variação do saldo (negativa = saiu). */
  v: number;
  saldo: number;
  motivo: string;
  /** Nome da outra pessoa, se houver. */
  com?: string;
}
export interface RegistroGlobal {
  t: number;
  tipo: "transferencia" | "admin" | "recompensa" | "compra" | "outro";
  de: string;
  para: string;
  valor: number;
  nota: string;
}

export function lerConfigZap(kv: KV): ConfigZap {
  const c = lerObjeto(kv, CHAVE_CFG, configZapPadrao);
  return { transferencias: c.transferencias !== false, taxa: inteiro(c.taxa, 0, 50, 0), maxTransferencia: inteiro(c.maxTransferencia, 1, MAX_SALDO, 100000), saldoInicial: inteiro(c.saldoInicial, 0, 1_000_000, 0) };
}
export const gravarConfigZap = (kv: KV, c: ConfigZap): boolean => salvarObjeto(kv, CHAVE_CFG, { ...configZapPadrao(), ...c });

export function saldo(kv: KV, id: string): number {
  if (!idValido(id)) return 0;
  const n = ler<unknown>(kv, P_SALDO + id, 1, () => 0);
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.min(MAX_SALDO, Math.floor(n)) : 0;
}
const definir = (kv: KV, id: string, n: number): void => void gravar(kv, P_SALDO + id, 1, Math.max(0, Math.min(MAX_SALDO, Math.floor(n))));

const validoT = (x: unknown): x is Transacao => typeof x === "object" && x !== null && typeof (x as Transacao).t === "number" && typeof (x as Transacao).v === "number";
const validoG = (x: unknown): x is RegistroGlobal => typeof x === "object" && x !== null && typeof (x as RegistroGlobal).t === "number" && typeof (x as RegistroGlobal).valor === "number";

function anotar(kv: KV, id: string, t: Transacao): void {
  const l = lerLista(kv, P_TRANS + id, validoT);
  l.push({ ...t, motivo: sanitizar(t.motivo, 60), ...(t.com ? { com: sanitizar(t.com, 32) } : {}) });
  salvarLista(kv, P_TRANS + id, l, 25);
}
function anotarGlobal(kv: KV, r: RegistroGlobal): void {
  const l = lerLista(kv, CHAVE_LOG, validoG);
  l.push({ ...r, de: sanitizar(r.de, 32), para: sanitizar(r.para, 32), nota: sanitizar(r.nota, 60) });
  salvarLista(kv, CHAVE_LOG, l, 80);
}

/** Últimas transações de um jogador, da mais nova para a mais antiga. */
export const historico = (kv: KV, id: string): Transacao[] => (idValido(id) ? lerLista(kv, P_TRANS + id, validoT).reverse() : []);
export const historicoGlobal = (kv: KV, limite = 20): RegistroGlobal[] => lerLista(kv, CHAVE_LOG, validoG).reverse().slice(0, limite);

/** Soma Zaps. Usado por recompensas, missões, eventos e correções da equipe. */
export function creditar(kv: KV, id: string, valor: number, agora: number, motivo: string, tipo: RegistroGlobal["tipo"] = "outro", quem = "sistema"): Resultado<number> {
  if (!idValido(id)) return falha("Jogador inválido.");
  if (!Number.isInteger(valor) || valor <= 0) return falha("O valor precisa ser um número inteiro maior que zero.");
  const antes = saldo(kv, id);
  if (antes + valor > MAX_SALDO) return falha("Isso passaria do saldo máximo.");
  definir(kv, id, antes + valor);
  anotar(kv, id, { t: agora, v: valor, saldo: antes + valor, motivo });
  anotarGlobal(kv, { t: agora, tipo, de: quem, para: id, valor, nota: motivo });
  return certo(antes + valor);
}

/** Tira Zaps. Nunca deixa o saldo negativo: sem saldo, falha e não muda nada. */
export function debitar(kv: KV, id: string, valor: number, agora: number, motivo: string, tipo: RegistroGlobal["tipo"] = "outro", quem = "sistema"): Resultado<number> {
  if (!idValido(id)) return falha("Jogador inválido.");
  if (!Number.isInteger(valor) || valor <= 0) return falha("O valor precisa ser um número inteiro maior que zero.");
  const antes = saldo(kv, id);
  if (antes < valor) return falha(`Saldo insuficiente (você tem ${formatarZap(antes)}).`);
  definir(kv, id, antes - valor);
  anotar(kv, id, { t: agora, v: -valor, saldo: antes - valor, motivo });
  anotarGlobal(kv, { t: agora, tipo, de: id, para: quem, valor, nota: motivo });
  return certo(antes - valor);
}

/** Define o saldo exato (correção da equipe). */
export function corrigir(kv: KV, id: string, novo: number, agora: number, motivo: string, quem: string): Resultado<number> {
  if (!idValido(id)) return falha("Jogador inválido.");
  if (!Number.isInteger(novo) || novo < 0 || novo > MAX_SALDO) return falha("Saldo inválido.");
  const antes = saldo(kv, id);
  definir(kv, id, novo);
  anotar(kv, id, { t: agora, v: novo - antes, saldo: novo, motivo: `Correção: ${motivo}` });
  anotarGlobal(kv, { t: agora, tipo: "admin", de: quem, para: id, valor: novo - antes, nota: `Correção: ${motivo}` });
  return certo(novo);
}

interface Diario {
  de: string;
  para: string;
  deAntes: number;
  paraAntes: number;
  deDepois: number;
  paraDepois: number;
}

/** Termina uma transferência que ficou pela metade (queda do servidor). Pode ser chamada sempre: é idempotente, regrava saldos absolutos. */
export function recuperarPendencia(kv: KV): boolean {
  const j = ler<Diario | undefined>(kv, CHAVE_DIARIO, 1, () => undefined);
  if (!j) return false;
  if (Number.isFinite(j.deDepois) && Number.isFinite(j.paraDepois) && idValido(j.de) && idValido(j.para)) {
    definir(kv, j.de, j.deDepois);
    definir(kv, j.para, j.paraDepois);
  }
  kv.delete(CHAVE_DIARIO);
  return true;
}

/** Envia Zaps de um jogador a outro. O diário grava os saldos finais ANTES de aplicar: se o servidor cair no meio, a recuperação completa sem duplicar nem perder. */
export function transferir(kv: KV, de: string, nomeDe: string, para: string, nomePara: string, valor: number, agora: number): Resultado<{ enviado: number; recebido: number; taxa: number }> {
  const cfg = lerConfigZap(kv);
  if (!cfg.transferencias) return falha("As transferências estão desligadas no momento.");
  if (!idValido(de) || !idValido(para)) return falha("Jogador inválido.");
  if (de === para) return falha("Você não pode enviar para si mesmo.");
  if (!Number.isInteger(valor) || valor <= 0) return falha("O valor precisa ser um número inteiro maior que zero.");
  if (valor > cfg.maxTransferencia) return falha(`O máximo por transferência é ${formatarZap(cfg.maxTransferencia)}.`);
  recuperarPendencia(kv);
  const taxa = Math.floor((valor * cfg.taxa) / 100);
  const total = valor + taxa;
  const sDe = saldo(kv, de);
  if (sDe < total) return falha(`Saldo insuficiente (precisa de ${formatarZap(total)}${taxa ? `, com taxa de ${formatarZap(taxa)}` : ""}).`);
  const sPara = saldo(kv, para);
  if (sPara + valor > MAX_SALDO) return falha("A pessoa passaria do saldo máximo.");
  const j: Diario = { de, para, deAntes: sDe, paraAntes: sPara, deDepois: sDe - total, paraDepois: sPara + valor };
  gravar(kv, CHAVE_DIARIO, 1, j);
  definir(kv, de, j.deDepois);
  definir(kv, para, j.paraDepois);
  anotar(kv, de, { t: agora, v: -total, saldo: j.deDepois, motivo: "Transferência enviada", com: nomePara });
  anotar(kv, para, { t: agora, v: valor, saldo: j.paraDepois, motivo: "Transferência recebida", com: nomeDe });
  anotarGlobal(kv, { t: agora, tipo: "transferencia", de: nomeDe, para: nomePara, valor, nota: taxa ? `taxa ${taxa}` : "" });
  kv.delete(CHAVE_DIARIO);
  return certo({ enviado: total, recebido: valor, taxa });
}

/** Maiores saldos. */
export function ranking(kv: KV, limite: number, nomes: (id: string) => string): { id: string; nome: string; saldo: number }[] {
  return kv
    .chaves(P_SALDO)
    .map((k) => k.slice(P_SALDO.length))
    .map((id) => ({ id, nome: nomes(id), saldo: saldo(kv, id) }))
    .filter((x) => x.saldo > 0)
    .sort((a, b) => b.saldo - a.saldo)
    .slice(0, limite);
}

/** Soma de todos os saldos (para o painel de economia). */
export const totalCirculando = (kv: KV): number => kv.chaves(P_SALDO).reduce((s, k) => s + saldo(kv, k.slice(P_SALDO.length)), 0);
