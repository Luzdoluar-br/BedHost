/** Filtro de palavras: ignora acento, maiúsculas, letras repetidas e trocas comuns (0=o, 1=i, 3=e, 4=a, @=a, $=s). Trabalha por palavra inteira. */
import { normalizar } from "../../../bedpanel/src/nucleo/texto.ts";

const TROCAS: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };

/** Forma de comparação de uma palavra: sem acento, minúscula, trocas aplicadas e letras repetidas juntadas ("puuuta" = "puta"). */
export function formaCanonica(palavra: string): string {
  const base = normalizar(palavra);
  let saida = "";
  for (const ch of base) {
    const c = TROCAS[ch] ?? ch;
    if (!/[a-z]/.test(c)) continue;
    if (saida.endsWith(c)) continue;
    saida += c;
  }
  return saida;
}

export interface ResultadoFiltro {
  texto: string;
  /** Quantas palavras proibidas foram achadas. */
  achadas: number;
}

/** Substitui cada palavra proibida por asteriscos do mesmo tamanho. Palavra com menos de 2 letras úteis nunca é filtrada (evita falso positivo). */
export function censurar(texto: string, proibidas: readonly string[]): ResultadoFiltro {
  const alvos = new Set(proibidas.map(formaCanonica).filter((p) => p.length >= 2));
  if (!alvos.size) return { texto, achadas: 0 };
  let achadas = 0;
  const saida = texto.replace(/[^\s.,;:!?¡¿()[\]{}"'<>/\\|]+/gu, (token) => {
    const forma = formaCanonica(token);
    if (forma.length >= 2 && alvos.has(forma)) {
      achadas++;
      return "*".repeat(token.length);
    }
    return token;
  });
  return { texto: saida, achadas };
}
