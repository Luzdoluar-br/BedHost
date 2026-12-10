import { gravar, ler, type KV } from "./armazenamento.ts";
import { idValido } from "./banimentos.ts";
import type { Nivel } from "./niveis.ts";
import { normalizar, sanitizar } from "./texto.ts";

/** O que o painel sabe de cada jogador que já entrou (também de quem está offline). */
export interface Ficha {
  id: string;
  nome: string;
  /** Primeira entrada (ms). */
  primeira: number;
  /** Última entrada (ms). */
  ultima: number;
  /** Tempo jogado, em segundos. */
  tempo: number;
  mortes: number;
  entradas: number;
  /** Último cargo visto na equipe. */
  nivel: Nivel;
}

const PREFIXO = "bp:j:";
const VERSAO = 1;

function lerFicha(kv: KV, id: string): Ficha | undefined {
  if (!idValido(id)) return undefined;
  const f = ler<Ficha | undefined>(kv, PREFIXO + id, VERSAO, () => undefined);
  if (!f || typeof f.id !== "string" || typeof f.nome !== "string") return undefined;
  return f;
}

export const obter = lerFicha;

/** Chamado quando o jogador entra no mundo. Cria a ficha na primeira vez. */
export function registrarEntrada(kv: KV, id: string, nome: string, agora: number, nivel: Nivel): Ficha | undefined {
  if (!idValido(id)) return undefined;
  const antiga = lerFicha(kv, id);
  const ficha: Ficha = {
    id,
    nome: sanitizar(nome, 32) || "?",
    primeira: antiga?.primeira ?? agora,
    ultima: agora,
    tempo: antiga?.tempo ?? 0,
    mortes: antiga?.mortes ?? 0,
    entradas: (antiga?.entradas ?? 0) + 1,
    nivel,
  };
  gravar(kv, PREFIXO + id, VERSAO, ficha);
  return ficha;
}

/** Soma tempo de jogo (segundos) à ficha. */
export function somarTempo(kv: KV, id: string, segundos: number): void {
  const f = lerFicha(kv, id);
  if (!f || !Number.isFinite(segundos) || segundos <= 0) return;
  f.tempo += Math.floor(segundos);
  gravar(kv, PREFIXO + id, VERSAO, f);
}

export function registrarMorte(kv: KV, id: string): void {
  const f = lerFicha(kv, id);
  if (!f) return;
  f.mortes += 1;
  gravar(kv, PREFIXO + id, VERSAO, f);
}

/** Atualiza o cargo guardado (usado quando a equipe muda o cargo de alguém). */
export function atualizarNivel(kv: KV, id: string, nivel: Nivel): void {
  const f = lerFicha(kv, id);
  if (!f) return;
  f.nivel = nivel;
  gravar(kv, PREFIXO + id, VERSAO, f);
}

export function todas(kv: KV): Ficha[] {
  const saida: Ficha[] = [];
  for (const k of kv.chaves(PREFIXO)) {
    const f = lerFicha(kv, k.slice(PREFIXO.length));
    if (f) saida.push(f);
  }
  return saida;
}

/** Busca por parte do nome (sem acento, sem diferença de maiúscula). Os que começam com o termo vêm primeiro. */
export function buscar(kv: KV, termo: string, limite: number): Ficha[] {
  const t = normalizar(sanitizar(termo, 32));
  if (!t) return [];
  const achadas = todas(kv)
    .map((f) => ({ f, n: normalizar(f.nome) }))
    .filter((x) => x.n.includes(t))
    .sort((a, b) => Number(b.n.startsWith(t)) - Number(a.n.startsWith(t)) || b.f.ultima - a.f.ultima);
  return achadas.slice(0, limite).map((x) => x.f);
}

/** Jogadores da equipe (cargo > 0) pela última vez que foram vistos. */
export function equipe(kv: KV): Ficha[] {
  return todas(kv)
    .filter((f) => f.nivel > 0)
    .sort((a, b) => b.nivel - a.nivel || a.nome.localeCompare(b.nome));
}
