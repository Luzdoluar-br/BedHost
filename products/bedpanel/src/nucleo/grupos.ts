import type { KV } from "./armazenamento.ts";
import { certo, falha, idLivre, lerLista, salvarLista, slug, type Resultado } from "./comum.ts";
import { idValido } from "./banimentos.ts";
import { ACOES, ehAcao, type Acao, type Nivel } from "./niveis.ts";
import { normalizar, sanitizar } from "./texto.ts";

/**
 * Grupo administrativo personalizado: dá um cargo base (Ajudante a Administrador) e ações extras a quem for do grupo.
 * Não existe grupo com nível de Dono. As ações fixas (abrir painel, configurações, permissões) nunca entram em grupo.
 */
export interface Grupo {
  id: string;
  nome: string;
  nivel: 1 | 2 | 3;
  acoes: Acao[];
}
export const MAX_GRUPOS = 12;
const CHAVE = "bp:g";
const P_MEMBRO = "bp:gj:";

const valido = (x: unknown): x is Grupo => typeof x === "object" && x !== null && typeof (x as Grupo).id === "string" && typeof (x as Grupo).nome === "string" && Array.isArray((x as Grupo).acoes);
export const listar = (kv: KV): Grupo[] => lerLista(kv, CHAVE, valido).map((g) => ({ ...g, nivel: (g.nivel >= 1 && g.nivel <= 3 ? g.nivel : 1) as 1 | 2 | 3, acoes: g.acoes.filter((a): a is Acao => typeof a === "string" && ehAcao(a) && !("fixa" in ACOES[a] && ACOES[a].fixa)) }));
export const obter = (kv: KV, id: string): Grupo | undefined => listar(kv).find((g) => g.id === id);

export interface DadosGrupo {
  nome: string;
  nivel: number;
  acoes: string[];
}
function limpar(d: DadosGrupo): Resultado<Omit<Grupo, "id">> {
  const nome = sanitizar(d.nome, 20);
  if (nome.length < 2) return falha("O nome precisa ter pelo menos 2 letras.");
  if (![1, 2, 3].includes(d.nivel)) return falha("O cargo base do grupo vai de Ajudante a Administrador.");
  const acoes = [...new Set(d.acoes)].filter((a): a is Acao => ehAcao(a) && !("fixa" in ACOES[a] && ACOES[a].fixa));
  return certo({ nome, nivel: d.nivel as 1 | 2 | 3, acoes });
}

export function criar(kv: KV, dados: DadosGrupo): Resultado<Grupo> {
  const d = limpar(dados);
  if (!d.ok) return d;
  const l = listar(kv);
  if (l.length >= MAX_GRUPOS) return falha(`O limite é de ${MAX_GRUPOS} grupos.`);
  if (l.some((g) => normalizar(g.nome) === normalizar(d.valor.nome))) return falha("Já existe um grupo com esse nome.");
  const g: Grupo = { id: idLivre(l.map((x) => x.id), slug(d.valor.nome)), ...d.valor };
  l.push(g);
  return salvarLista(kv, CHAVE, l, MAX_GRUPOS) ? certo(g) : falha("Não consegui gravar.");
}

export function editar(kv: KV, id: string, dados: DadosGrupo): Resultado<Grupo> {
  const d = limpar(dados);
  if (!d.ok) return d;
  const l = listar(kv);
  const g = l.find((x) => x.id === id);
  if (!g) return falha("Esse grupo não existe mais.");
  if (l.some((x) => x.id !== id && normalizar(x.nome) === normalizar(d.valor.nome))) return falha("Já existe um grupo com esse nome.");
  Object.assign(g, d.valor);
  return salvarLista(kv, CHAVE, l, MAX_GRUPOS) ? certo(g) : falha("Não consegui gravar.");
}

export function excluir(kv: KV, id: string): Resultado {
  const l = listar(kv);
  if (!l.some((g) => g.id === id)) return falha("Esse grupo não existe mais.");
  if (!salvarLista(kv, CHAVE, l.filter((g) => g.id !== id), MAX_GRUPOS)) return falha("Não consegui gravar.");
  for (const k of kv.chaves(P_MEMBRO)) if (kv.get(k) === id) kv.delete(k);
  return certo(undefined);
}

/** Coloca o jogador no grupo (ou tira, com null). */
export function atribuir(kv: KV, jogador: string, grupo: string | null): Resultado {
  if (!idValido(jogador)) return falha("Jogador inválido.");
  if (grupo === null) {
    kv.delete(P_MEMBRO + jogador);
    return certo(undefined);
  }
  if (!obter(kv, grupo)) return falha("Esse grupo não existe mais.");
  kv.set(P_MEMBRO + jogador, grupo);
  return certo(undefined);
}

export function grupoDe(kv: KV, jogador: string): Grupo | undefined {
  if (!idValido(jogador)) return undefined;
  const id = kv.get(P_MEMBRO + jogador);
  return id ? obter(kv, id) : undefined;
}

export const membros = (kv: KV, grupo: string): string[] => kv.chaves(P_MEMBRO).filter((k) => kv.get(k) === grupo).map((k) => k.slice(P_MEMBRO.length));

/** Cargo efetivo: o maior entre o das tags e o do grupo. Quem é Dono (ou operador) nunca é rebaixado por um grupo. */
export const nivelComGrupo = (nivelBase: Nivel, g: Grupo | undefined): Nivel => (g && g.nivel > nivelBase ? g.nivel : nivelBase);
export const grupoLibera = (g: Grupo | undefined, acao: Acao): boolean => !!g && g.acoes.includes(acao);
