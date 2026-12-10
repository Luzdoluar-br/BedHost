/** Funções de texto puras (sem Minecraft): formatação em português e limpeza de entradas digitadas por jogadores. */

const CONTROLE = /[\u0000-\u001f\u007f]/g;

/** Tira códigos de cor (§), quebras de linha e caracteres de controle. Nunca confie em texto digitado por jogador. */
export function sanitizar(texto: unknown, max: number): string {
  const s = typeof texto === "string" ? texto : "";
  return s.replace(/§./gu, "").replace(CONTROLE, " ").replace(/\s{2,}/g, " ").trim().slice(0, max);
}

/** Para colocar um texto dentro de um comando do jogo (ex.: motivo do kick): sem aspas, barras nem quebras. */
export function paraComando(texto: unknown, max: number): string {
  return sanitizar(texto, max).replace(/["\\]/g, "").trim();
}

/** Minúsculas e sem acento: para buscar nomes sem se importar com a grafia. */
export function normalizar(texto: string): string {
  let s = texto.toLowerCase();
  try {
    s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  } catch {
    /* motor sem normalize: segue só com minúsculas */
  }
  return s.trim();
}

/** 3725 -> "1 h 02 min". Abaixo de 1 min mostra segundos. */
export function formatarDuracao(segundos: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(segundos) ? segundos : 0));
  if (s < 60) return `${s} s`;
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d} d ${h} h`;
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")} min`;
  return `${m} min`;
}

/** Hora de Brasília (UTC-3, sem horário de verão desde 2019): "10/12/2026 14:05". `ms` é o relógio do servidor (Date.now). */
export function formatarData(ms: number, deslocamentoHoras = -3): string {
  if (!Number.isFinite(ms) || ms <= 0) return "nunca";
  const d = new Date(ms + deslocamentoHoras * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** Quanto falta até `ate` ("2 d 3 h"), ou "permanente" quando ate = 0. */
export function formatarRestante(ate: number, agora: number): string {
  if (ate === 0) return "permanente";
  return formatarDuracao((ate - agora) / 1000);
}

export const DURACOES_BAN = [
  { rotulo: "1 hora", segundos: 3600 },
  { rotulo: "1 dia", segundos: 86400 },
  { rotulo: "7 dias", segundos: 7 * 86400 },
  { rotulo: "30 dias", segundos: 30 * 86400 },
  { rotulo: "Permanente", segundos: 0 },
] as const;
