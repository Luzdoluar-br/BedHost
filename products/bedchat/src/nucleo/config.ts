/** Configuração do BedChat. Tudo puro: validada e limpa aqui antes de ser gravada ou usada. */
import { sanitizar } from "../../../bedpanel/src/nucleo/texto.ts";

/** Símbolo do rank, [CARGO] colorido, nome e a mensagem. Sem {glyph} o símbolo não aparece. */
export const FORMATO_PADRAO = "{glyph} {tag} {rankcolor}{player}§r §8»§r {message}";
/** Formatos padrão de versões anteriores: quem nunca mudou o formato recebe o novo. */
const FORMATOS_ANTIGOS = ["{rankcolor}[{rank}]§r {player} §8»§r {message}", "{glyph} {rankcolor}[{rank}]§r {player} §8»§r {message}", "{glyph} {tag} {player} §8»§r {message}"];

export interface ConfigChat {
  /** Desligado: o chat volta ao vanilla (o módulo não mexe em nada). */
  ativo: boolean;
  formato: string;
  /** Formato por rank (id do rank -> formato). Vence o global. */
  formatosPorRank: Record<string, string>;
  /** Formato por jogador (nome em minúsculas -> formato). Vence o do rank. */
  formatosPorJogador: Record<string, string>;
  canais: { local: boolean; raioLocal: number; staff: boolean; vip: boolean; cla: boolean; ajuda: boolean; anuncios: boolean };
  filtro: { ativo: boolean; palavras: string[]; acao: "censurar" | "bloquear" };
  antispam: { ativo: boolean; maxMensagens: number; janelaSeg: number; bloquearRepetidas: boolean; maxMaiusculasPct: number };
  /** Modo lento: segundos mínimos entre duas mensagens do mesmo jogador (0 = desligado). Equipe é isenta. */
  lentoSeg: number;
  mencoes: boolean;
  mensagemPrivada: boolean;
  /** Encaminha as mensagens do chat global ao BedBridge (se instalado). */
  discord: boolean;
}

export const configPadrao = (): ConfigChat => ({
  ativo: true,
  formato: FORMATO_PADRAO,
  formatosPorRank: {},
  formatosPorJogador: {},
  canais: { local: true, raioLocal: 64, staff: true, vip: true, cla: true, ajuda: true, anuncios: true },
  filtro: { ativo: false, palavras: [], acao: "censurar" },
  antispam: { ativo: true, maxMensagens: 5, janelaSeg: 8, bloquearRepetidas: true, maxMaiusculasPct: 70 },
  lentoSeg: 0,
  mencoes: true,
  mensagemPrivada: true,
  discord: true,
});

const MAX_FORMATO = 160;
const MAX_ENTRADAS = 40;
const num = (v: unknown, min: number, max: number, padrao: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : padrao);
const bool = (v: unknown, padrao: boolean): boolean => (typeof v === "boolean" ? v : padrao);
const obj = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Um formato precisa ter pelo menos {message} (senão a mensagem some) e tamanho razoável. */
export function formatoValido(f: unknown): f is string {
  return typeof f === "string" && f.length > 0 && f.length <= MAX_FORMATO && f.includes("{message}");
}

function mapaDeFormatos(v: unknown, chaveRegex: RegExp, minusculas: boolean): Record<string, string> {
  const saida: Record<string, string> = {};
  for (const [k, f] of Object.entries(obj(v)).slice(0, MAX_ENTRADAS)) {
    const chave = minusculas ? k.toLowerCase() : k;
    if (chaveRegex.test(chave) && formatoValido(f)) saida[chave] = f;
  }
  return saida;
}

/** Aceita qualquer lixo (dados antigos, mensagem de outro módulo, valor editado à mão) e devolve uma configuração válida. */
export function sanearConfig(bruto: unknown): ConfigChat {
  const b = obj(bruto);
  const p = configPadrao();
  const c = obj(b.canais);
  const f = obj(b.filtro);
  const a = obj(b.antispam);
  const palavras = Array.isArray(f.palavras) ? f.palavras.filter((x): x is string => typeof x === "string").map((x) => sanitizar(x, 24).toLowerCase()).filter((x) => x.length >= 2).slice(0, 200) : p.filtro.palavras;
  return {
    ativo: bool(b.ativo, p.ativo),
    formato: formatoValido(b.formato) && !FORMATOS_ANTIGOS.includes(b.formato) ? b.formato : p.formato,
    formatosPorRank: mapaDeFormatos(b.formatosPorRank, /^[a-z0-9-]{1,24}$/, false),
    formatosPorJogador: mapaDeFormatos(b.formatosPorJogador, /^[^\s§]{1,32}$/, true),
    canais: {
      local: bool(c.local, p.canais.local),
      raioLocal: num(c.raioLocal, 8, 512, p.canais.raioLocal),
      staff: bool(c.staff, p.canais.staff),
      vip: bool(c.vip, p.canais.vip),
      cla: bool(c.cla, p.canais.cla),
      ajuda: bool(c.ajuda, p.canais.ajuda),
      anuncios: bool(c.anuncios, p.canais.anuncios),
    },
    filtro: { ativo: bool(f.ativo, p.filtro.ativo), palavras: [...new Set(palavras)], acao: f.acao === "bloquear" ? "bloquear" : "censurar" },
    antispam: {
      ativo: bool(a.ativo, p.antispam.ativo),
      maxMensagens: num(a.maxMensagens, 2, 30, p.antispam.maxMensagens),
      janelaSeg: num(a.janelaSeg, 2, 120, p.antispam.janelaSeg),
      bloquearRepetidas: bool(a.bloquearRepetidas, p.antispam.bloquearRepetidas),
      maxMaiusculasPct: num(a.maxMaiusculasPct, 30, 100, p.antispam.maxMaiusculasPct),
    },
    lentoSeg: num(b.lentoSeg, 0, 300, p.lentoSeg),
    mencoes: bool(b.mencoes, p.mencoes),
    mensagemPrivada: bool(b.mensagemPrivada, p.mensagemPrivada),
    discord: bool(b.discord, p.discord),
  };
}
