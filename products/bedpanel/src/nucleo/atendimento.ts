import type { KV } from "./armazenamento.ts";
import { certo, falha, inteiro, lerLista, salvarLista, type Resultado } from "./comum.ts";
import { idValido } from "./banimentos.ts";
import { sanitizar } from "./texto.ts";

// ------------------------------------------------------------------ tickets (atendimento)
export interface MensagemTicket {
  por: string;
  staff: boolean;
  t: number;
  texto: string;
}
export type EstadoTicket = "aberto" | "respondido" | "fechado";
export interface Ticket {
  n: number;
  aid: string;
  autor: string;
  assunto: string;
  estado: EstadoTicket;
  msgs: MensagemTicket[];
  t: number;
}
const C_TICKETS = "bp:tk";
const C_TICKETS_N = "bp:tkn";
export const MAX_ABERTOS_POR_JOGADOR = 2;
const tValido = (x: unknown): x is Ticket => typeof x === "object" && x !== null && typeof (x as Ticket).n === "number" && Array.isArray((x as Ticket).msgs);
export const listarTickets = (kv: KV): Ticket[] => lerLista(kv, C_TICKETS, tValido);
export const obterTicket = (kv: KV, n: number): Ticket | undefined => listarTickets(kv).find((t) => t.n === n);
const salvarT = (kv: KV, l: Ticket[]): boolean => {
  const fechados = l.filter((t) => t.estado === "fechado").slice(-30);
  return salvarLista(kv, C_TICKETS, [...fechados, ...l.filter((t) => t.estado !== "fechado")].sort((a, b) => a.n - b.n), 80);
};

export function abrirTicket(kv: KV, autor: { id: string; nome: string }, assunto: string, texto: string, agora: number): Resultado<Ticket> {
  if (!idValido(autor.id)) return falha("Jogador inválido.");
  const a = sanitizar(assunto, 40);
  const t = sanitizar(texto, 240);
  if (a.length < 3 || t.length < 5) return falha("Preencha o assunto (3+ letras) e explique o problema (5+ letras).");
  const l = listarTickets(kv);
  if (l.filter((x) => x.aid === autor.id && x.estado !== "fechado").length >= MAX_ABERTOS_POR_JOGADOR) return falha(`Você já tem ${MAX_ABERTOS_POR_JOGADOR} tickets abertos. Espere a equipe responder.`);
  const n = inteiro(Number(kv.get(C_TICKETS_N) ?? 1), 1, 1_000_000, 1);
  kv.set(C_TICKETS_N, String(n + 1));
  const tk: Ticket = { n, aid: autor.id, autor: sanitizar(autor.nome, 32), assunto: a, estado: "aberto", msgs: [{ por: sanitizar(autor.nome, 32), staff: false, t: agora, texto: t }], t: agora };
  l.push(tk);
  return salvarT(kv, l) ? certo(tk) : falha("Não consegui gravar.");
}

export function responderTicket(kv: KV, n: number, por: { nome: string; staff: boolean }, texto: string, agora: number): Resultado<Ticket> {
  const t = sanitizar(texto, 240);
  if (t.length < 2) return falha("Escreva a resposta.");
  const l = listarTickets(kv);
  const tk = l.find((x) => x.n === n);
  if (!tk || tk.estado === "fechado") return falha("Esse ticket já foi fechado.");
  tk.msgs.push({ por: sanitizar(por.nome, 32), staff: por.staff, t: agora, texto: t });
  while (tk.msgs.length > 12) tk.msgs.splice(1, 1);
  tk.estado = por.staff ? "respondido" : "aberto";
  return salvarT(kv, l) ? certo(tk) : falha("Não consegui gravar.");
}

export function fecharTicket(kv: KV, n: number): Resultado<Ticket> {
  const l = listarTickets(kv);
  const tk = l.find((x) => x.n === n);
  if (!tk || tk.estado === "fechado") return falha("Esse ticket já foi fechado.");
  tk.estado = "fechado";
  return salvarT(kv, l) ? certo(tk) : falha("Não consegui gravar.");
}

// ------------------------------------------------------------------ sugestões
export type EstadoSugestao = "nova" | "analisando" | "aceita" | "recusada";
export const ROTULO_SUGESTAO: Record<EstadoSugestao, string> = { nova: "Nova", analisando: "Em análise", aceita: "Aceita", recusada: "Recusada" };
export interface Sugestao {
  n: number;
  aid: string;
  autor: string;
  texto: string;
  t: number;
  estado: EstadoSugestao;
  /** +1 a favor, -1 contra, por jogador. */
  votos: Record<string, 1 | -1>;
}
const C_SUG = "bp:sg";
const C_SUG_N = "bp:sgn";
const sValida = (x: unknown): x is Sugestao => typeof x === "object" && x !== null && typeof (x as Sugestao).n === "number" && typeof (x as Sugestao).texto === "string";
export const listarSugestoes = (kv: KV): Sugestao[] => lerLista(kv, C_SUG, sValida);
export const placar = (s: Sugestao): number => Object.values(s.votos).reduce<number>((a, v) => a + v, 0);

export function criarSugestao(kv: KV, autor: { id: string; nome: string }, texto: string, agora: number): Resultado<Sugestao> {
  if (!idValido(autor.id)) return falha("Jogador inválido.");
  const t = sanitizar(texto, 200);
  if (t.length < 10) return falha("Explique a sugestão com pelo menos 10 letras.");
  const l = listarSugestoes(kv);
  if (l.some((s) => s.aid === autor.id && s.texto === t)) return falha("Você já enviou essa sugestão.");
  const n = inteiro(Number(kv.get(C_SUG_N) ?? 1), 1, 1_000_000, 1);
  kv.set(C_SUG_N, String(n + 1));
  const s: Sugestao = { n, aid: autor.id, autor: sanitizar(autor.nome, 32), texto: t, t: agora, estado: "nova", votos: {} };
  l.push(s);
  return salvarLista(kv, C_SUG, l, 80) ? certo(s) : falha("Não consegui gravar.");
}

export function votarSugestao(kv: KV, n: number, jogador: string, voto: 1 | -1): Resultado {
  if (!idValido(jogador)) return falha("Jogador inválido.");
  const l = listarSugestoes(kv);
  const s = l.find((x) => x.n === n);
  if (!s) return falha("Essa sugestão não existe mais.");
  if (s.aid === jogador) return falha("Você não pode votar na sua própria sugestão.");
  if (s.estado === "aceita" || s.estado === "recusada") return falha("Essa sugestão já foi decidida.");
  s.votos[jogador] = voto;
  return salvarLista(kv, C_SUG, l, 80) ? certo(undefined) : falha("Não consegui gravar.");
}

export function mudarEstadoSugestao(kv: KV, n: number, estado: EstadoSugestao): Resultado<Sugestao> {
  const l = listarSugestoes(kv);
  const s = l.find((x) => x.n === n);
  if (!s) return falha("Essa sugestão não existe mais.");
  s.estado = estado;
  return salvarLista(kv, C_SUG, l, 80) ? certo(s) : falha("Não consegui gravar.");
}
