import type { KV } from "./armazenamento.ts";
import { certo, falha, idLivre, inteiro, lerLista, lerObjeto, numeroDoDia, salvarLista, salvarObjeto, slug, type Resultado } from "./comum.ts";
import { idValido } from "./banimentos.ts";
import { normalizar, sanitizar } from "./texto.ts";

export type TipoMissao = "diaria" | "semanal" | "especial";
export type TipoObjetivo = "matar" | "minerar" | "jogar";
export const ROTULO_TIPO_MISSAO: Record<TipoMissao, string> = { diaria: "Diária", semanal: "Semanal", especial: "Conquista" };
export const ROTULO_OBJETIVO: Record<TipoObjetivo, string> = { matar: "Matar", minerar: "Minerar", jogar: "Jogar (minutos)" };

export interface Missao {
  id: string;
  nome: string;
  tipo: TipoMissao;
  objetivo: TipoObjetivo;
  /** Id da entidade ou do bloco (ex.: "minecraft:zombie"), ou "qualquer". Ignorado em "jogar". */
  alvo: string;
  qtd: number;
  premio: number;
  ativa: boolean;
}
interface Progresso {
  n: number;
  ciclo: number;
  pago: boolean;
}

const CHAVE = "bp:mi";
const P_PROG = "bp:mp:";
const P_TOTAL = "bp:mt:";
export const MAX_MISSOES = 40;
const RE_ALVO = /^(qualquer|[a-z0-9_]+:[a-z0-9_./]+)$/;

const valida = (x: unknown): x is Missao => typeof x === "object" && x !== null && typeof (x as Missao).id === "string" && typeof (x as Missao).qtd === "number";
export const listar = (kv: KV): Missao[] => lerLista(kv, CHAVE, valida);

export interface DadosMissao {
  nome: string;
  tipo: TipoMissao;
  objetivo: TipoObjetivo;
  alvo: string;
  qtd: number;
  premio: number;
}
export function criar(kv: KV, d: DadosMissao): Resultado<Missao> {
  const nome = sanitizar(d.nome, 28);
  if (nome.length < 3) return falha("O nome precisa ter pelo menos 3 letras.");
  if (!["diaria", "semanal", "especial"].includes(d.tipo)) return falha("Tipo inválido.");
  if (!["matar", "minerar", "jogar"].includes(d.objetivo)) return falha("Objetivo inválido.");
  const alvo = d.objetivo === "jogar" ? "qualquer" : d.alvo.trim().toLowerCase();
  if (!RE_ALVO.test(alvo)) return falha('Alvo inválido: use "qualquer" ou um id como minecraft:zombie.');
  const l = listar(kv);
  if (l.length >= MAX_MISSOES) return falha(`O limite é de ${MAX_MISSOES} missões.`);
  if (l.some((m) => normalizar(m.nome) === normalizar(nome))) return falha("Já existe uma missão com esse nome.");
  const m: Missao = { id: idLivre(l.map((x) => x.id), slug(nome)), nome, tipo: d.tipo, objetivo: d.objetivo, alvo, qtd: inteiro(d.qtd, 1, 1_000_000, 1), premio: inteiro(d.premio, 0, 1_000_000, 0), ativa: true };
  l.push(m);
  return salvarLista(kv, CHAVE, l, MAX_MISSOES) ? certo(m) : falha("Não consegui gravar.");
}

export function alternar(kv: KV, id: string): Resultado {
  const l = listar(kv);
  const m = l.find((x) => x.id === id);
  if (!m) return falha("Essa missão não existe mais.");
  m.ativa = !m.ativa;
  return salvarLista(kv, CHAVE, l, MAX_MISSOES) ? certo(undefined) : falha("Não consegui gravar.");
}
export function excluir(kv: KV, id: string): Resultado {
  const l = listar(kv);
  if (!l.some((m) => m.id === id)) return falha("Essa missão não existe mais.");
  return salvarLista(kv, CHAVE, l.filter((m) => m.id !== id), MAX_MISSOES) ? certo(undefined) : falha("Não consegui gravar.");
}

/** Número do ciclo atual: dia, semana (começa na segunda) ou 0 (conquista, vale uma vez só). */
export const cicloAtual = (tipo: TipoMissao, agora: number): number => (tipo === "diaria" ? numeroDoDia(agora) : tipo === "semanal" ? Math.floor((numeroDoDia(agora) + 3) / 7) : 0);

const lerProg = (kv: KV, jogador: string): Record<string, Progresso> => lerObjeto<Record<string, Progresso>>(kv, P_PROG + jogador, () => ({}));

export interface EstadoMissao {
  missao: Missao;
  n: number;
  completa: boolean;
}
export function estadoDoJogador(kv: KV, jogador: string, agora: number): EstadoMissao[] {
  if (!idValido(jogador)) return [];
  const p = lerProg(kv, jogador);
  return listar(kv)
    .filter((m) => m.ativa)
    .map((m) => {
      const x = p[m.id];
      const n = x && x.ciclo === cicloAtual(m.tipo, agora) ? x.n : 0;
      return { missao: m, n: Math.min(n, m.qtd), completa: n >= m.qtd };
    });
}

export const totalConcluidas = (kv: KV, jogador: string): number => {
  const t = lerObjeto<{ n?: number }>(kv, P_TOTAL + jogador, () => ({}));
  return typeof t.n === "number" ? t.n : 0;
};

/** Soma progresso nas missões que combinam com o que o jogador fez. Devolve as que acabaram de ser completadas (o prêmio sai uma vez só por ciclo). */
export function registrar(kv: KV, jogador: string, objetivo: TipoObjetivo, alvo: string, qtd: number, agora: number): Missao[] {
  if (!idValido(jogador) || !Number.isFinite(qtd) || qtd <= 0) return [];
  const casam = listar(kv).filter((m) => m.ativa && m.objetivo === objetivo && (m.alvo === "qualquer" || m.alvo === alvo));
  if (!casam.length) return [];
  const p = lerProg(kv, jogador);
  const novas: Missao[] = [];
  for (const m of casam) {
    const ciclo = cicloAtual(m.tipo, agora);
    const atual = p[m.id];
    const x: Progresso = atual && atual.ciclo === ciclo ? atual : { n: 0, ciclo, pago: false };
    p[m.id] = x;
    if (x.pago) continue;
    x.n += Math.floor(qtd);
    if (x.n >= m.qtd) {
      x.pago = true;
      novas.push(m);
    }
  }
  salvarObjeto(kv, P_PROG + jogador, p);
  if (novas.length) salvarObjeto(kv, P_TOTAL + jogador, { n: totalConcluidas(kv, jogador) + novas.length });
  return novas;
}

export function ranking(kv: KV, limite: number, nomes: (id: string) => string): { id: string; nome: string; total: number }[] {
  return kv
    .chaves(P_TOTAL)
    .map((k) => k.slice(P_TOTAL.length))
    .map((id) => ({ id, nome: nomes(id), total: totalConcluidas(kv, id) }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, limite);
}
