import { LIMITE_VALOR, gravar, ler, type KV } from "./armazenamento.ts";
import { idValido } from "./banimentos.ts";
import { sanitizar } from "./texto.ts";

export type EstadoDenuncia = "aberta" | "resolvida" | "rejeitada";

export interface Denuncia {
  n: number;
  t: number;
  /** Quem denunciou. */
  aid: string;
  autor: string;
  /** Quem foi denunciado. */
  did: string;
  alvo: string;
  motivo: string;
  estado: EstadoDenuncia;
  /** Quem resolveu/rejeitou e quando. */
  por?: string;
  tr?: number;
}

interface Dados {
  prox: number;
  itens: Denuncia[];
}

const CHAVE = "bp:d";
const VERSAO = 1;
const MAXIMO = 80;
/** Cada jogador pode ter até este número de denúncias abertas ao mesmo tempo. */
export const MAX_ABERTAS_POR_AUTOR = 3;
/** Intervalo mínimo entre duas denúncias do mesmo autor contra o mesmo alvo (ms). */
export const INTERVALO_MESMO_ALVO = 10 * 60 * 1000;

const ESTADOS = new Set<string>(["aberta", "resolvida", "rejeitada"]);

function lerDados(kv: KV): Dados {
  const d = ler<Dados>(kv, CHAVE, VERSAO, () => ({ prox: 1, itens: [] }));
  if (!d || typeof d.prox !== "number" || !Array.isArray(d.itens)) return { prox: 1, itens: [] };
  return { prox: d.prox, itens: d.itens.filter((x) => x && typeof x.n === "number" && ESTADOS.has(x.estado)) };
}

function salvar(kv: KV, d: Dados): boolean {
  // descarta primeiro as já encerradas (as mais antigas), depois as mais antigas de todas
  while (d.itens.length > MAXIMO || JSON.stringify({ v: VERSAO, d }).length > LIMITE_VALOR) {
    const i = d.itens.findIndex((x) => x.estado !== "aberta");
    if (d.itens.length <= 1) return false;
    d.itens.splice(i >= 0 ? i : 0, 1);
  }
  return gravar(kv, CHAVE, VERSAO, d);
}

export type ResultadoCriar = { ok: true; denuncia: Denuncia } | { ok: false; motivo: string };

export function criar(kv: KV, e: { t: number; aid: string; autor: string; did: string; alvo: string; motivo: string }): ResultadoCriar {
  if (!idValido(e.aid) || !idValido(e.did)) return { ok: false, motivo: "Jogador inválido." };
  if (e.aid === e.did) return { ok: false, motivo: "Você não pode denunciar a si mesmo." };
  const motivo = sanitizar(e.motivo, 160);
  if (motivo.length < 5) return { ok: false, motivo: "Explique o motivo com pelo menos 5 letras." };
  const d = lerDados(kv);
  const minhas = d.itens.filter((x) => x.aid === e.aid);
  if (minhas.filter((x) => x.estado === "aberta").length >= MAX_ABERTAS_POR_AUTOR) {
    return { ok: false, motivo: `Você já tem ${MAX_ABERTAS_POR_AUTOR} denúncias aguardando análise. Espere a equipe responder.` };
  }
  if (minhas.some((x) => x.did === e.did && e.t - x.t < INTERVALO_MESMO_ALVO)) {
    return { ok: false, motivo: "Você já denunciou este jogador há pouco tempo." };
  }
  const nova: Denuncia = { n: d.prox, t: Math.floor(e.t), aid: e.aid, autor: sanitizar(e.autor, 32) || "?", did: e.did, alvo: sanitizar(e.alvo, 32) || "?", motivo, estado: "aberta" };
  d.itens.push(nova);
  d.prox += 1;
  if (!salvar(kv, d)) return { ok: false, motivo: "Não foi possível guardar a denúncia." };
  return { ok: true, denuncia: nova };
}

/** Da mais nova para a mais antiga. */
export function listar(kv: KV, estado?: EstadoDenuncia): Denuncia[] {
  return lerDados(kv)
    .itens.filter((x) => !estado || x.estado === estado)
    .reverse();
}

export const obter = (kv: KV, n: number): Denuncia | undefined => lerDados(kv).itens.find((x) => x.n === n);

export const contarAbertas = (kv: KV): number => lerDados(kv).itens.filter((x) => x.estado === "aberta").length;

/** Encerra uma denúncia aberta. Devolve a denúncia atualizada ou undefined se não existe ou já estava encerrada. */
export function encerrar(kv: KV, n: number, estado: Exclude<EstadoDenuncia, "aberta">, por: string, agora: number): Denuncia | undefined {
  const d = lerDados(kv);
  const x = d.itens.find((i) => i.n === n);
  if (!x || x.estado !== "aberta") return undefined;
  x.estado = estado;
  x.por = sanitizar(por, 32);
  x.tr = Math.floor(agora);
  return salvar(kv, d) ? x : undefined;
}
