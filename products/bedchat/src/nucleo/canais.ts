/** Canais do chat, escolhidos pelo primeiro caractere da mensagem. Sem prefixo vale o canal global. */
import type { ConfigChat } from "./config.ts";

export type Canal = "global" | "local" | "staff" | "vip" | "cla" | "ajuda" | "anuncios";

export const PREFIXOS: Record<Exclude<Canal, "global">, string> = { local: "~", cla: "#", staff: "$", vip: "+", ajuda: "?", anuncios: "*" };
export const ROTULO_CANAL: Record<Canal, { nome: string; cor: string }> = {
  global: { nome: "", cor: "7" },
  local: { nome: "Local", cor: "b" },
  staff: { nome: "Equipe", cor: "c" },
  vip: { nome: "VIP", cor: "e" },
  cla: { nome: "Clã", cor: "6" },
  ajuda: { nome: "Ajuda", cor: "a" },
  anuncios: { nome: "Anúncio", cor: "d" },
};

/** "!texto" fala no global mesmo quando o prefixo de outro canal poderia valer. */
export function analisarCanal(mensagem: string, cfg: ConfigChat): { canal: Canal; texto: string; ligado: boolean } {
  const m = mensagem.trimStart();
  const primeiro = m[0];
  if (primeiro === "!") return { canal: "global", texto: m.slice(1).trim(), ligado: true };
  for (const [canal, p] of Object.entries(PREFIXOS) as [Exclude<Canal, "global">, string][]) {
    if (primeiro === p) return { canal, texto: m.slice(1).trim(), ligado: cfg.canais[canal] };
  }
  return { canal: "global", texto: m.trim(), ligado: true };
}

/** Linha com a marca do canal no começo (global não leva marca). */
export function comMarca(canal: Canal, linha: string): string {
  const r = ROTULO_CANAL[canal];
  return r.nome ? `§8[§${r.cor}${r.nome}§8]§r ${linha}` : linha;
}
