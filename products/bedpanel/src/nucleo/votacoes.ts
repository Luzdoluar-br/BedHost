import type { KV } from "./armazenamento.ts";
import { certo, falha, inteiro, lerLista, salvarLista, type Resultado } from "./comum.ts";
import { idValido } from "./banimentos.ts";
import { sanitizar } from "./texto.ts";

export interface Votacao {
  n: number;
  pergunta: string;
  opcoes: string[];
  fim: number;
  autor: string;
  aberta: boolean;
  /** Jogador -> índice da opção escolhida. */
  votos: Record<string, number>;
}
const CHAVE = "bp:vo";
const CHAVE_PROX = "bp:von";
const valida = (x: unknown): x is Votacao => typeof x === "object" && x !== null && typeof (x as Votacao).n === "number" && Array.isArray((x as Votacao).opcoes);
export const listar = (kv: KV): Votacao[] => lerLista(kv, CHAVE, valida);
export const obter = (kv: KV, n: number): Votacao | undefined => listar(kv).find((v) => v.n === n);
const salvar = (kv: KV, l: Votacao[]): boolean => salvarLista(kv, CHAVE, l, 20);

export function criar(kv: KV, pergunta: string, opcoes: string[], duracaoMin: number, autor: string, agora: number): Resultado<Votacao> {
  const p = sanitizar(pergunta, 80);
  if (p.length < 5) return falha("Escreva a pergunta com pelo menos 5 letras.");
  const o = opcoes.map((x) => sanitizar(x, 30)).filter(Boolean);
  if (o.length < 2 || o.length > 6) return falha("Use de 2 a 6 opções.");
  if (new Set(o.map((x) => x.toLowerCase())).size !== o.length) return falha("As opções não podem se repetir.");
  const l = listar(kv);
  if (l.filter((v) => v.aberta).length >= 3) return falha("Já há 3 votações abertas. Encerre uma antes.");
  const n = inteiro(Number(kv.get(CHAVE_PROX) ?? 1), 1, 1_000_000, 1);
  kv.set(CHAVE_PROX, String(n + 1));
  const v: Votacao = { n, pergunta: p, opcoes: o, fim: agora + inteiro(duracaoMin, 1, 10080, 60) * 60000, autor: sanitizar(autor, 32), aberta: true, votos: {} };
  l.push(v);
  return salvar(kv, l) ? certo(v) : falha("Não consegui gravar.");
}

export function votar(kv: KV, n: number, jogador: string, opcao: number, agora: number): Resultado {
  if (!idValido(jogador)) return falha("Jogador inválido.");
  const l = listar(kv);
  const v = l.find((x) => x.n === n);
  if (!v || !v.aberta || agora >= v.fim) return falha("Essa votação já terminou.");
  if (!Number.isInteger(opcao) || opcao < 0 || opcao >= v.opcoes.length) return falha("Opção inválida.");
  if (jogador in v.votos) return falha("Você já votou nessa votação.");
  v.votos[jogador] = opcao;
  return salvar(kv, l) ? certo(undefined) : falha("Não consegui gravar.");
}

export const contagem = (v: Votacao): number[] => {
  const c = v.opcoes.map(() => 0);
  for (const o of Object.values(v.votos)) if (c[o] !== undefined) c[o] += 1;
  return c;
};

export function encerrar(kv: KV, n: number): Resultado<Votacao> {
  const l = listar(kv);
  const v = l.find((x) => x.n === n);
  if (!v || !v.aberta) return falha("Essa votação já terminou.");
  v.aberta = false;
  return salvar(kv, l) ? certo(v) : falha("Não consegui gravar.");
}

/** Fecha as votações cujo prazo passou. Devolve as que fecharam, para o jogo anunciar o resultado. */
export function fecharVencidas(kv: KV, agora: number): Votacao[] {
  const l = listar(kv);
  const fechadas = l.filter((v) => v.aberta && agora >= v.fim);
  if (!fechadas.length) return [];
  for (const v of fechadas) v.aberta = false;
  salvar(kv, l);
  return fechadas;
}
