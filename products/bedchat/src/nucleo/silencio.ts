/** Jogadores silenciados (com prazo) e histórico recente do chat. Dados simples, gravados pelo jogo como texto JSON. */

export interface Silencio {
  nome: string;
  /** Fim (ms). */
  ate: number;
  por: string;
}

export type MapaSilencio = Record<string, Silencio>;

const MAX_MINUTOS = 60 * 24 * 30;

export function silenciar(mapa: MapaSilencio, id: string, nome: string, minutos: number, por: string, agora: number): MapaSilencio {
  const novo = { ...mapa };
  if (!/^[0-9-]{1,40}$/.test(id) || !Number.isFinite(minutos) || minutos <= 0) {
    delete novo[id];
    return novo;
  }
  novo[id] = { nome: nome.slice(0, 32), ate: agora + Math.min(MAX_MINUTOS, Math.floor(minutos)) * 60_000, por: por.slice(0, 32) };
  return novo;
}

/** Silêncio em vigor (ou undefined se não há ou já venceu). */
export const silencioDe = (mapa: MapaSilencio, id: string, agora: number): Silencio | undefined => {
  const s = mapa[id];
  return s && s.ate > agora ? s : undefined;
};

export function limparVencidos(mapa: MapaSilencio, agora: number): MapaSilencio {
  return Object.fromEntries(Object.entries(mapa).filter(([, s]) => s.ate > agora));
}

export function sanearMapa(bruto: unknown): MapaSilencio {
  const saida: MapaSilencio = {};
  if (typeof bruto !== "object" || bruto === null) return saida;
  for (const [id, s] of Object.entries(bruto as Record<string, unknown>).slice(0, 500)) {
    const x = s as Partial<Silencio>;
    if (/^[0-9-]{1,40}$/.test(id) && typeof x?.ate === "number" && typeof x.nome === "string") saida[id] = { nome: x.nome.slice(0, 32), ate: x.ate, por: String(x.por ?? "").slice(0, 32) };
  }
  return saida;
}

// ------------------------------------------------------------------ histórico
export interface EntradaHistorico {
  t: number;
  jogador: string;
  canal: string;
  texto: string;
}

export const MAX_HISTORICO = 100;

export function acrescentar(h: EntradaHistorico[], e: EntradaHistorico): EntradaHistorico[] {
  const novo = [...h, { ...e, jogador: e.jogador.slice(0, 32), texto: e.texto.slice(0, 200) }];
  return novo.length > MAX_HISTORICO ? novo.slice(novo.length - MAX_HISTORICO) : novo;
}
