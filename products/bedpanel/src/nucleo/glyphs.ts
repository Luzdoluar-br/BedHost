/**
 * Glyphs de rank: etiquetas de texto curtas (2 a 5 letras) em pixel art, desenhadas na fonte do resource pack (rp/font/glyph_E6.png, células de 32 px).
 * O código de cada um é U+E600 + posição na lista. A ORDEM precisa bater com tools/gerar_assets.py (conferido no build).
 * O jogo só mostra a etiqueta se o jogador tem o BedPanel_RP; sem ele aparece um quadradinho, por isso os glyphs podem ser desligados nas configurações.
 */
export const GLYPHS = ["dono", "ceo", "dir", "adm", "mod", "ajud", "vip", "vipmais", "mvp", "dev", "staff", "build", "yt", "pro", "jog", "novo", "iespada", "icoroa", "idiamante", "iestrela", "iescudo", "imartelo", "icoracao", "iouro", "iraio", "ichama", "ilivro", "ispada", "membro"] as const;
export type NomeGlyph = (typeof GLYPHS)[number];

/** Texto de cada etiqueta (é o que aparece desenhado no jogo). */
export const ROTULO_GLYPH: Record<NomeGlyph, string> = {
  dono: "DONO",
  ceo: "CEO",
  dir: "DIR",
  adm: "ADM",
  mod: "MOD",
  ajud: "AJUD",
  vip: "VIP",
  vipmais: "VIP+",
  mvp: "MVP",
  dev: "DEV",
  staff: "STAFF",
  build: "BUILD",
  yt: "YT",
  pro: "PRO",
  jog: "JOG",
  novo: "NOVO",
  iespada: "Símbolo: espada azul",
  icoroa: "Símbolo: coroa dourada",
  idiamante: "Símbolo: diamante",
  iestrela: "Símbolo: estrela roxa",
  iescudo: "Símbolo: escudo vermelho",
  imartelo: "Símbolo: martelo",
  icoracao: "Símbolo: coração verde",
  iouro: "Símbolo: estrela dourada",
  iraio: "Símbolo: raio",
  ichama: "Símbolo: chama",
  ilivro: "Símbolo: livro",
  ispada: "Símbolo: espada de ferro",
  membro: "MEMBRO",
};

/** Símbolos (desenhos) e placas (palavra numa plaquinha colorida): o cargo pode ter os dois. Os símbolos começam com "i". */
const ehSimbolo = (n: NomeGlyph): boolean => n.startsWith("i");
export const SIMBOLOS: readonly NomeGlyph[] = GLYPHS.filter(ehSimbolo);
export const PLACAS: readonly NomeGlyph[] = GLYPHS.filter((n) => !ehSimbolo(n));

const BASE = 0xe600;

/** Caractere do glyph na fonte. Posição inválida devolve texto vazio. */
export function caractereDoGlyph(indice: number | null | undefined): string {
  if (typeof indice !== "number" || !Number.isInteger(indice) || indice < 0 || indice >= GLYPHS.length) return "";
  return String.fromCharCode(BASE + indice);
}
