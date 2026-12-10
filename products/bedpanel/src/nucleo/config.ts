import { gravar, ler, type KV } from "./armazenamento.ts";
import { sanearSobrescritas, type Sobrescritas } from "./niveis.ts";

export interface Config {
  /** Operadores do mundo (permissão de operador do Minecraft) contam como Dono no painel. */
  opsSaoDonos: boolean;
  /** Avisa a equipe online quando alguém é advertido, expulso ou banido. */
  avisarEquipe: boolean;
  /** Usa o visual azul personalizado (precisa do pack BedPanel_RP). Desligue se outro addon também mudar os formulários. */
  visual: boolean;
  /** Mostra o rank (glyph e prefixo) na placa de nome sobre a cabeça. */
  nomeComRank: boolean;
  /** Usa os glyphs de rank (precisa do pack BedPanel_RP em quem joga; sem ele aparece um quadradinho). */
  glyphs: boolean;
  /** Quantas ações o registro da equipe guarda (as mais antigas saem primeiro). */
  maxAuditoria: number;
  /** Níveis mínimos alterados pelo Dono (só o que difere do padrão). */
  permissoes: Sobrescritas;
}

export const LIMITE_AUDITORIA = { min: 20, max: 300 } as const;

export function configPadrao(): Config {
  return { opsSaoDonos: true, avisarEquipe: true, visual: true, nomeComRank: true, glyphs: true, maxAuditoria: 150, permissoes: {} };
}

const CHAVE = "bp:c";
const VERSAO = 1;

/** Aceita qualquer coisa vinda do armazenamento e devolve uma configuração válida (campos ruins voltam ao padrão). */
export function sanearConfig(bruto: unknown): Config {
  const padrao = configPadrao();
  if (typeof bruto !== "object" || bruto === null) return padrao;
  const b = bruto as Record<string, unknown>;
  const max = typeof b.maxAuditoria === "number" && Number.isFinite(b.maxAuditoria) ? Math.round(b.maxAuditoria) : padrao.maxAuditoria;
  return {
    opsSaoDonos: typeof b.opsSaoDonos === "boolean" ? b.opsSaoDonos : padrao.opsSaoDonos,
    avisarEquipe: typeof b.avisarEquipe === "boolean" ? b.avisarEquipe : padrao.avisarEquipe,
    visual: typeof b.visual === "boolean" ? b.visual : padrao.visual,
    nomeComRank: typeof b.nomeComRank === "boolean" ? b.nomeComRank : padrao.nomeComRank,
    glyphs: typeof b.glyphs === "boolean" ? b.glyphs : padrao.glyphs,
    maxAuditoria: Math.min(LIMITE_AUDITORIA.max, Math.max(LIMITE_AUDITORIA.min, max)),
    permissoes: sanearSobrescritas(b.permissoes),
  };
}

export function lerConfig(kv: KV): Config {
  return sanearConfig(ler<unknown>(kv, CHAVE, VERSAO, () => ({})));
}

export function gravarConfig(kv: KV, config: Config): boolean {
  return gravar(kv, CHAVE, VERSAO, sanearConfig(config));
}
