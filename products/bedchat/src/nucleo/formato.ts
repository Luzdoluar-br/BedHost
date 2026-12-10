/** Montagem da linha do chat: variáveis, escolha do formato (jogador > rank > global) e menções. */
import { normalizar, sanitizar } from "../../../bedpanel/src/nucleo/texto.ts";
import type { ConfigChat } from "./config.ts";

export const VARIAVEIS = ["player", "rank", "glyph", "tag", "rankcolor", "prefix", "message", "clan", "world", "time"] as const;
export type Variavel = (typeof VARIAVEIS)[number];

export interface RankInfo {
  id: string;
  nome: string;
  cor: string;
  /** Caractere do glyph (vazio se o rank não tem). */
  glyph: string;
  /** Placa do cargo em pixel art (caractere da fonte); vazio = usar o nome em texto. */
  placa?: string;
  prefixo: string;
}

export interface ClaInfo {
  tag: string;
  cor: string;
  nome: string;
}

export interface DadosLinha {
  jogador: string;
  rank?: RankInfo;
  cla?: ClaInfo;
  mundo: string;
  /** Hora local "HH:MM". */
  hora: string;
  mensagem: string;
}

export const MAX_LINHA = 480;

/** O texto digitado pelo jogador nunca leva códigos de formatação nem quebras de linha. */
export const limparMensagem = (texto: string): string => sanitizar(texto, 256);

const MAPA_MUNDO: Record<string, string> = { overworld: "Overworld", nether: "Nether", the_end: "End" };
export const nomeDoMundo = (dimensaoId: string): string => MAPA_MUNDO[dimensaoId.replace(/^minecraft:/, "")] ?? dimensaoId.replace(/^minecraft:/, "");

/** Escolhe o formato: jogador (por nome) > rank > global. */
export function escolherFormato(cfg: ConfigChat, nome: string, rankId: string | undefined): string {
  return cfg.formatosPorJogador[nome.toLowerCase()] ?? (rankId ? cfg.formatosPorRank[rankId] : undefined) ?? cfg.formato;
}

/** Valor de cada variável (já limpo: valores de jogadores nunca trazem § nem chaves). */
export function valoresDas(d: DadosLinha): Record<Variavel, string> {
  const limpo = (t: string, max: number): string => sanitizar(t, max).replace(/[{}]/g, "");
  return {
    player: limpo(d.jogador, 32),
    rank: limpo(d.rank?.nome ?? "", 24),
    glyph: d.rank?.glyph ? `§f${d.rank.glyph}§r` : "", // §f: o símbolo mantém as cores do desenho
    tag: d.rank?.placa ? `§f${d.rank.placa}§r` : d.rank?.nome ? `§${d.rank.cor ?? "7"}[${limpo(d.rank.nome, 24)}]§r` : "",
    rankcolor: d.rank?.cor ? `§${d.rank.cor}` : "§7",
    prefix: d.rank?.prefixo ? `${limpo(d.rank.prefixo, 12)} ` : "",
    message: d.mensagem,
    clan: d.cla ? `§${d.cla.cor}[${limpo(d.cla.tag, 5)}]§r` : "",
    world: limpo(d.mundo, 24),
    time: limpo(d.hora, 5),
  };
}

/**
 * Troca {variável} pelos valores. Variável desconhecida some. Uma passada só: o valor de uma variável nunca é lido como outra
 * (um jogador chamado "{message}" não consegue duplicar nada). Espaços duplos causados por variáveis vazias são juntados.
 */
export function renderizar(formato: string, d: DadosLinha): string {
  const v = valoresDas(d);
  const linha = formato.replace(/\{([a-z]+)\}/g, (_m, nome: string) => (nome in v ? v[nome as Variavel] : ""));
  return linha.replace(/ {2,}/g, " ").replace(/^ +/, "").slice(0, MAX_LINHA);
}

// ------------------------------------------------------------------ menções
/** Nomes (da lista dada) citados com @ no texto, sem repetir. Aceita @Nome e @"Nome Com Espaço" não: nomes de jogador sem espaço bastam. */
export function encontrarMencoes(texto: string, nomes: readonly string[]): string[] {
  const achados = new Set<string>();
  const baixo = normalizar(texto);
  for (const nome of nomes) {
    const alvo = `@${normalizar(nome)}`;
    let i = baixo.indexOf(alvo);
    while (i >= 0) {
      const depois = baixo[i + alvo.length];
      if (depois === undefined || !/[a-z0-9_]/.test(depois)) {
        achados.add(nome);
        break;
      }
      i = baixo.indexOf(alvo, i + 1);
    }
  }
  return [...achados];
}

/** Destaca cada menção (@Nome) em amarelo e volta à cor normal. */
export function destacarMencoes(texto: string, nomes: readonly string[]): string {
  let saida = texto;
  for (const nome of [...nomes].sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`@${nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9_])`, "gi");
    saida = saida.replace(re, (m) => `§e${m}§r`);
  }
  return saida;
}
