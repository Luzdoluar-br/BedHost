import type { KV } from "./armazenamento.ts";
import { certo, falha, lerLista, salvarLista, type Resultado } from "./comum.ts";
import { idValido } from "./banimentos.ts";
import { normalizar, sanitizar } from "./texto.ts";

export type Papel = "recruta" | "membro" | "oficial" | "vice" | "lider";
export const PAPEIS: Papel[] = ["recruta", "membro", "oficial", "vice", "lider"];
export const ROTULO_PAPEL: Record<Papel, string> = { recruta: "Recruta", membro: "Membro", oficial: "Oficial", vice: "Vice-líder", lider: "Líder" };
const peso = (p: Papel): number => PAPEIS.indexOf(p);

export interface Membro {
  id: string;
  nome: string;
  papel: Papel;
  desde: number;
}
export interface EventoCla {
  t: number;
  texto: string;
}
export interface Cla {
  id: string;
  nome: string;
  tag: string;
  cor: string;
  descricao: string;
  criado: number;
  membros: Membro[];
  solicitacoes: { id: string; nome: string; t: number }[];
  banco: number;
  xp: number;
  aliados: string[];
  rivais: string[];
  historico: EventoCla[];
}
export interface Convite {
  cla: string;
  por: string;
  t: number;
}

const P_CLA = "bp:cl:";
const P_DE = "bp:cj:";
const P_CONVITES = "bp:ci:";
export const VALIDADE_CONVITE = 24 * 3600 * 1000;
export const MAX_CLAS = 100;
const RE_NOME = /^[\p{L}\p{N}][\p{L}\p{N} _-]{2,15}$/u;
const RE_TAG = /^[A-Z0-9]{2,5}$/;
const CORES = new Set("0123456789abcdef".split(""));

export const nivelDoCla = (xp: number): number => Math.min(20, 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 50)));
export const maxMembros = (c: Cla): number => Math.min(50, 8 + 4 * (nivelDoCla(c.xp) - 1));

const claValido = (x: unknown): x is Cla => typeof x === "object" && x !== null && typeof (x as Cla).id === "string" && Array.isArray((x as Cla).membros);

export function obter(kv: KV, id: string): Cla | undefined {
  const b = kv.get(P_CLA + id);
  if (!b) return undefined;
  try {
    const v = (JSON.parse(b) as { d?: unknown }).d;
    return claValido(v) ? v : undefined;
  } catch {
    return undefined;
  }
}
const gravarCla = (kv: KV, c: Cla): boolean => {
  const t = JSON.stringify({ v: 1, d: c });
  if (t.length > 30000) return false;
  kv.set(P_CLA + c.id, t);
  return true;
};
export const listar = (kv: KV): Cla[] => kv.chaves(P_CLA).map((k) => obter(kv, k.slice(P_CLA.length))).filter((c): c is Cla => !!c).sort((a, b) => b.xp - a.xp || a.nome.localeCompare(b.nome));
export const claDe = (kv: KV, jogador: string): Cla | undefined => {
  if (!idValido(jogador)) return undefined;
  const id = kv.get(P_DE + jogador);
  return id ? obter(kv, id) : undefined;
};
export const papelDe = (c: Cla, jogador: string): Papel | undefined => c.membros.find((m) => m.id === jogador)?.papel;
const nota = (c: Cla, t: number, texto: string): void => {
  c.historico.push({ t, texto: sanitizar(texto, 80) });
  while (c.historico.length > 30) c.historico.shift();
};

export interface DadosCla {
  nome: string;
  tag: string;
  cor: string;
  descricao: string;
}
function limparDados(d: DadosCla): Resultado<DadosCla> {
  const nome = sanitizar(d.nome, 16);
  const tag = sanitizar(d.tag, 5).toUpperCase();
  if (!RE_NOME.test(nome)) return falha("Nome inválido: use de 3 a 16 letras ou números.");
  if (!RE_TAG.test(tag)) return falha("A tag precisa ter de 2 a 5 letras ou números (sem acento).");
  if (!CORES.has(d.cor)) return falha("Cor inválida.");
  return certo({ nome, tag, cor: d.cor, descricao: sanitizar(d.descricao, 80) });
}
const igual = (a: string, b: string): boolean => normalizar(a) === normalizar(b);

export function criar(kv: KV, lider: { id: string; nome: string }, dados: DadosCla, agora: number): Resultado<Cla> {
  if (!idValido(lider.id)) return falha("Jogador inválido.");
  if (claDe(kv, lider.id)) return falha("Você já está em um clã. Saia dele primeiro.");
  const d = limparDados(dados);
  if (!d.ok) return d;
  const todos = listar(kv);
  if (todos.length >= MAX_CLAS) return falha("O servidor atingiu o limite de clãs.");
  if (todos.some((c) => igual(c.nome, d.valor.nome))) return falha("Já existe um clã com esse nome.");
  if (todos.some((c) => c.tag === d.valor.tag)) return falha("Já existe um clã com essa tag.");
  let n = 1;
  while (kv.get(P_CLA + `c${n}`) !== undefined) n++;
  const cla: Cla = { id: `c${n}`, ...d.valor, criado: agora, membros: [{ id: lider.id, nome: sanitizar(lider.nome, 32), papel: "lider", desde: agora }], solicitacoes: [], banco: 0, xp: 0, aliados: [], rivais: [], historico: [] };
  nota(cla, agora, `Clã criado por ${lider.nome}`);
  if (!gravarCla(kv, cla)) return falha("Não consegui gravar.");
  kv.set(P_DE + lider.id, cla.id);
  return certo(cla);
}

const exigePapel = (c: Cla, quem: string, minimo: Papel): Resultado<Papel> => {
  const p = papelDe(c, quem);
  return p && peso(p) >= peso(minimo) ? certo(p) : falha(`Só ${ROTULO_PAPEL[minimo]} ou acima pode fazer isso.`);
};

export function editar(kv: KV, id: string, quem: string, dados: DadosCla, agora: number): Resultado<Cla> {
  const c = obter(kv, id);
  if (!c) return falha("Esse clã não existe mais.");
  const r = exigePapel(c, quem, "vice");
  if (!r.ok) return r;
  const d = limparDados(dados);
  if (!d.ok) return d;
  const todos = listar(kv);
  if (todos.some((x) => x.id !== id && igual(x.nome, d.valor.nome))) return falha("Já existe um clã com esse nome.");
  if (todos.some((x) => x.id !== id && x.tag === d.valor.tag)) return falha("Já existe um clã com essa tag.");
  Object.assign(c, d.valor);
  nota(c, agora, "Informações do clã alteradas");
  return gravarCla(kv, c) ? certo(c) : falha("Não consegui gravar.");
}

const convitesDe = (kv: KV, jogador: string, agora: number): Convite[] =>
  lerLista<Convite>(kv, P_CONVITES + jogador, (x): x is Convite => typeof x === "object" && x !== null && typeof (x as Convite).cla === "string").filter((c) => agora - c.t < VALIDADE_CONVITE && (obter(kv, c.cla)?.criado ?? Infinity) <= c.t);
export const convitesPendentes = (kv: KV, jogador: string, agora: number): Convite[] => (idValido(jogador) ? convitesDe(kv, jogador, agora) : []);

export function convidar(kv: KV, claId: string, quem: string, alvo: { id: string; nome: string }, agora: number): Resultado {
  const c = obter(kv, claId);
  if (!c) return falha("Esse clã não existe mais.");
  const r = exigePapel(c, quem, "oficial");
  if (!r.ok) return r;
  if (!idValido(alvo.id)) return falha("Jogador inválido.");
  if (claDe(kv, alvo.id)) return falha(`${alvo.nome} já está em um clã.`);
  if (c.membros.length >= maxMembros(c)) return falha("O clã está cheio. Suba de nível para ter mais vagas.");
  const l = convitesDe(kv, alvo.id, agora).filter((x) => x.cla !== claId);
  l.push({ cla: claId, por: quem, t: agora });
  return salvarLista(kv, P_CONVITES + alvo.id, l, 10) ? certo(undefined) : falha("Não consegui gravar.");
}

function entrar(kv: KV, c: Cla, jogador: { id: string; nome: string }, agora: number): Resultado<Cla> {
  if (c.membros.length >= maxMembros(c)) return falha("O clã está cheio.");
  c.membros.push({ id: jogador.id, nome: sanitizar(jogador.nome, 32), papel: "recruta", desde: agora });
  c.solicitacoes = c.solicitacoes.filter((s) => s.id !== jogador.id);
  nota(c, agora, `${jogador.nome} entrou`);
  if (!gravarCla(kv, c)) return falha("Não consegui gravar.");
  kv.set(P_DE + jogador.id, c.id);
  kv.delete(P_CONVITES + jogador.id);
  return certo(c);
}

export function aceitarConvite(kv: KV, jogador: { id: string; nome: string }, claId: string, agora: number): Resultado<Cla> {
  if (claDe(kv, jogador.id)) return falha("Você já está em um clã.");
  if (!convitesDe(kv, jogador.id, agora).some((x) => x.cla === claId)) return falha("Esse convite não vale mais.");
  const c = obter(kv, claId);
  return c ? entrar(kv, c, jogador, agora) : falha("Esse clã não existe mais.");
}

export function recusarConvite(kv: KV, jogador: string, claId: string, agora: number): void {
  salvarLista(kv, P_CONVITES + jogador, convitesDe(kv, jogador, agora).filter((x) => x.cla !== claId), 10);
}

export function solicitarEntrada(kv: KV, jogador: { id: string; nome: string }, claId: string, agora: number): Resultado {
  if (claDe(kv, jogador.id)) return falha("Você já está em um clã.");
  const c = obter(kv, claId);
  if (!c) return falha("Esse clã não existe mais.");
  if (c.solicitacoes.some((s) => s.id === jogador.id)) return falha("Você já pediu para entrar nesse clã.");
  if (c.solicitacoes.length >= 20) return falha("Esse clã já tem pedidos demais esperando.");
  c.solicitacoes.push({ id: jogador.id, nome: sanitizar(jogador.nome, 32), t: agora });
  return gravarCla(kv, c) ? certo(undefined) : falha("Não consegui gravar.");
}

export function responderSolicitacao(kv: KV, claId: string, quem: string, jogadorId: string, aceitar: boolean, agora: number): Resultado {
  const c = obter(kv, claId);
  if (!c) return falha("Esse clã não existe mais.");
  const r = exigePapel(c, quem, "oficial");
  if (!r.ok) return r;
  const s = c.solicitacoes.find((x) => x.id === jogadorId);
  if (!s) return falha("Esse pedido não existe mais.");
  if (!aceitar) {
    c.solicitacoes = c.solicitacoes.filter((x) => x.id !== jogadorId);
    return gravarCla(kv, c) ? certo(undefined) : falha("Não consegui gravar.");
  }
  if (claDe(kv, jogadorId)) {
    c.solicitacoes = c.solicitacoes.filter((x) => x.id !== jogadorId);
    gravarCla(kv, c);
    return falha("Essa pessoa já entrou em outro clã.");
  }
  const e = entrar(kv, c, { id: s.id, nome: s.nome }, agora);
  return e.ok ? certo(undefined) : e;
}

export function sair(kv: KV, jogador: string, agora: number): Resultado {
  const c = claDe(kv, jogador);
  if (!c) return falha("Você não está em um clã.");
  const m = c.membros.find((x) => x.id === jogador);
  if (!m) return falha("Você não está em um clã.");
  if (m.papel === "lider") return falha("O líder precisa passar a liderança ou dissolver o clã.");
  c.membros = c.membros.filter((x) => x.id !== jogador);
  nota(c, agora, `${m.nome} saiu`);
  if (!gravarCla(kv, c)) return falha("Não consegui gravar.");
  kv.delete(P_DE + jogador);
  return certo(undefined);
}

export function expulsar(kv: KV, claId: string, quem: string, alvo: string, agora: number): Resultado {
  const c = obter(kv, claId);
  if (!c) return falha("Esse clã não existe mais.");
  const r = exigePapel(c, quem, "oficial");
  if (!r.ok) return r;
  const m = c.membros.find((x) => x.id === alvo);
  if (!m) return falha("Essa pessoa não está no clã.");
  if (peso(m.papel) >= peso(r.valor)) return falha("Você só expulsa quem tem papel menor que o seu.");
  c.membros = c.membros.filter((x) => x.id !== alvo);
  nota(c, agora, `${m.nome} foi expulso`);
  if (!gravarCla(kv, c)) return falha("Não consegui gravar.");
  kv.delete(P_DE + alvo);
  return certo(undefined);
}

/** Muda o papel de um membro. Só vice ou líder; só para um papel abaixo do próprio; e o líder muda por transferência. */
export function mudarPapel(kv: KV, claId: string, quem: string, alvo: string, novo: Papel, agora: number): Resultado {
  const c = obter(kv, claId);
  if (!c) return falha("Esse clã não existe mais.");
  const r = exigePapel(c, quem, "vice");
  if (!r.ok) return r;
  const m = c.membros.find((x) => x.id === alvo);
  if (!m) return falha("Essa pessoa não está no clã.");
  if (novo === "lider") return falha("Para trocar o líder use a transferência de liderança.");
  if (peso(m.papel) >= peso(r.valor) || peso(novo) >= peso(r.valor)) return falha("Você só mexe em papéis abaixo do seu.");
  m.papel = novo;
  nota(c, agora, `${m.nome} agora é ${ROTULO_PAPEL[novo]}`);
  return gravarCla(kv, c) ? certo(undefined) : falha("Não consegui gravar.");
}

export function transferirLideranca(kv: KV, claId: string, quem: string, novoLider: string, agora: number): Resultado {
  const c = obter(kv, claId);
  if (!c) return falha("Esse clã não existe mais.");
  const r = exigePapel(c, quem, "lider");
  if (!r.ok) return r;
  const m = c.membros.find((x) => x.id === novoLider);
  const eu = c.membros.find((x) => x.id === quem);
  if (!m || !eu || m.id === eu.id) return falha("Escolha outro membro do clã.");
  eu.papel = "vice";
  m.papel = "lider";
  nota(c, agora, `${m.nome} agora é o líder`);
  return gravarCla(kv, c) ? certo(undefined) : falha("Não consegui gravar.");
}

/** Dissolve o clã. O banco volta para o líder (devolve o valor para a camada do jogo creditar). */
export function dissolver(kv: KV, claId: string, quem: string): Resultado<{ banco: number }> {
  const c = obter(kv, claId);
  if (!c) return falha("Esse clã não existe mais.");
  const r = exigePapel(c, quem, "lider");
  if (!r.ok) return r;
  for (const m of c.membros) kv.delete(P_DE + m.id);
  kv.delete(P_CLA + claId);
  for (const o of listar(kv)) {
    const a = o.aliados.filter((x) => x !== claId);
    const b = o.rivais.filter((x) => x !== claId);
    if (a.length !== o.aliados.length || b.length !== o.rivais.length) gravarCla(kv, { ...o, aliados: a, rivais: b });
  }
  return certo({ banco: c.banco });
}

/** Põe Zaps no banco do clã (a camada do jogo já tirou do jogador). Dá 1 de XP a cada 10 Zaps. */
export function depositar(kv: KV, claId: string, quem: string, valor: number, agora: number): Resultado<Cla> {
  const c = obter(kv, claId);
  if (!c) return falha("Esse clã não existe mais.");
  const r = exigePapel(c, quem, "membro");
  if (!r.ok) return r;
  if (!Number.isInteger(valor) || valor <= 0) return falha("Valor inválido.");
  c.banco += valor;
  c.xp += Math.floor(valor / 10);
  nota(c, agora, `${c.membros.find((m) => m.id === quem)?.nome ?? "?"} depositou ${valor}`);
  return gravarCla(kv, c) ? certo(c) : falha("Não consegui gravar.");
}

export function sacar(kv: KV, claId: string, quem: string, valor: number, agora: number): Resultado<Cla> {
  const c = obter(kv, claId);
  if (!c) return falha("Esse clã não existe mais.");
  const r = exigePapel(c, quem, "vice");
  if (!r.ok) return r;
  if (!Number.isInteger(valor) || valor <= 0) return falha("Valor inválido.");
  if (c.banco < valor) return falha("O banco do clã não tem esse valor.");
  c.banco -= valor;
  c.xp = Math.max(0, c.xp - Math.floor(valor / 10)); // o XP do depósito sai junto: senão dá para fazer XP depositando e sacando
  nota(c, agora, `${c.membros.find((m) => m.id === quem)?.nome ?? "?"} sacou ${valor}`);
  return gravarCla(kv, c) ? certo(c) : falha("Não consegui gravar.");
}

export function darXp(kv: KV, claId: string, xp: number): void {
  const c = obter(kv, claId);
  if (!c || !Number.isFinite(xp) || xp <= 0) return;
  c.xp += Math.floor(xp);
  gravarCla(kv, c);
}

/** Alianças e rivalidades: só o líder; um clã não pode ser aliado e rival ao mesmo tempo. */
export function relacionar(kv: KV, claId: string, quem: string, outro: string, tipo: "aliado" | "rival" | "nenhum", agora: number): Resultado {
  const c = obter(kv, claId);
  const o = obter(kv, outro);
  if (!c || !o) return falha("Esse clã não existe mais.");
  const r = exigePapel(c, quem, "lider");
  if (!r.ok) return r;
  if (c.id === o.id) return falha("Escolha outro clã.");
  c.aliados = c.aliados.filter((x) => x !== outro);
  c.rivais = c.rivais.filter((x) => x !== outro);
  if (tipo === "aliado") c.aliados.push(outro);
  if (tipo === "rival") c.rivais.push(outro);
  nota(c, agora, tipo === "nenhum" ? `Relação com ${o.nome} removida` : `${tipo === "aliado" ? "Aliança" : "Rivalidade"} com ${o.nome}`);
  return gravarCla(kv, c) ? certo(undefined) : falha("Não consegui gravar.");
}

/** Apagar um clã à força (administração). Devolve o banco para a camada do jogo. */
export function excluirPelaEquipe(kv: KV, claId: string): Resultado<{ banco: number; lider?: string }> {
  const c = obter(kv, claId);
  if (!c) return falha("Esse clã não existe mais.");
  const lider = c.membros.find((m) => m.papel === "lider")?.id;
  const r = dissolver(kv, claId, lider ?? "");
  if (r.ok) return certo({ banco: r.valor.banco, lider });
  for (const m of c.membros) kv.delete(P_DE + m.id);
  kv.delete(P_CLA + claId);
  return certo({ banco: c.banco, lider });
}

export const tabelaPublica = (kv: KV): Record<string, { tag: string; cor: string; nome: string }> => Object.fromEntries(listar(kv).map((c) => [c.id, { tag: c.tag, cor: c.cor, nome: c.nome }]));

