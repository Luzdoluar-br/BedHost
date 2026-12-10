import type { KV } from "./armazenamento.ts";
import { certo, falha, idLivre, inteiro, lerLista, salvarLista, slug, type Resultado } from "./comum.ts";
import { normalizar, sanitizar } from "./texto.ts";

export type TipoProduto = "kit" | "rank";
export interface Produto {
  id: string;
  nome: string;
  categoria: string;
  /** Preço em Zaps. */
  preco: number;
  tipo: TipoProduto;
  /** Id do kit ou do rank entregue. */
  ref: string;
  /** Para rank: dias de duração (0 = permanente). */
  dias: number;
  ativo: boolean;
}
export interface Cupom {
  codigo: string;
  /** Desconto em % (1 a 90). */
  pct: number;
  /** Máximo de usos (0 = ilimitado). */
  max: number;
  usados: number;
  /** Fim da validade em ms (0 = não vence). */
  ate: number;
}
export interface Compra {
  t: number;
  jogador: string;
  produto: string;
  preco: number;
  cupom?: string;
  origem: "zaps" | "externa";
}
export interface Entrega {
  /** Identificador único vindo da plataforma de pagamento (garante que a mesma compra não entregue duas vezes). */
  id: string;
  jogador: string;
  produto: string;
}

export const MAX_PRODUTOS = 60;
const C_PROD = "bp:lp";
const C_CUPOM = "bp:lc";
const C_COMPRAS = "bp:lh";
const C_ENTREGUES = "bp:le";
const C_PENDENTES = "bp:lq";

const prodValido = (x: unknown): x is Produto => typeof x === "object" && x !== null && typeof (x as Produto).id === "string" && typeof (x as Produto).preco === "number";
const cupomValido = (x: unknown): x is Cupom => typeof x === "object" && x !== null && typeof (x as Cupom).codigo === "string" && typeof (x as Cupom).pct === "number";

export const listarProdutos = (kv: KV): Produto[] => lerLista(kv, C_PROD, prodValido);
export const obterProduto = (kv: KV, id: string): Produto | undefined => listarProdutos(kv).find((p) => p.id === id);
export const listarCupons = (kv: KV): Cupom[] => lerLista(kv, C_CUPOM, cupomValido);

export interface DadosProduto {
  nome: string;
  categoria: string;
  preco: number;
  tipo: TipoProduto;
  ref: string;
  dias: number;
}
function limpar(d: DadosProduto): Resultado<DadosProduto> {
  const nome = sanitizar(d.nome, 24);
  if (nome.length < 2) return falha("O nome precisa ter pelo menos 2 letras.");
  if (!d.ref) return falha("Escolha o que o produto entrega.");
  if (d.tipo !== "kit" && d.tipo !== "rank") return falha("Tipo de produto inválido.");
  return certo({ nome, categoria: sanitizar(d.categoria, 16) || "Geral", preco: inteiro(d.preco, 0, 1_000_000_000, 0), tipo: d.tipo, ref: d.ref, dias: d.tipo === "rank" ? inteiro(d.dias, 0, 3650, 0) : 0 });
}

export function criarProduto(kv: KV, dados: DadosProduto): Resultado<Produto> {
  const d = limpar(dados);
  if (!d.ok) return d;
  const l = listarProdutos(kv);
  if (l.length >= MAX_PRODUTOS) return falha(`O limite é de ${MAX_PRODUTOS} produtos.`);
  if (l.some((p) => normalizar(p.nome) === normalizar(d.valor.nome))) return falha("Já existe um produto com esse nome.");
  const p: Produto = { id: idLivre(l.map((x) => x.id), slug(d.valor.nome)), ...d.valor, ativo: true };
  l.push(p);
  return salvarLista(kv, C_PROD, l, MAX_PRODUTOS) ? certo(p) : falha("Não consegui gravar.");
}

export function editarProduto(kv: KV, id: string, dados: DadosProduto, ativo: boolean): Resultado<Produto> {
  const d = limpar(dados);
  if (!d.ok) return d;
  const l = listarProdutos(kv);
  const p = l.find((x) => x.id === id);
  if (!p) return falha("Esse produto não existe mais.");
  if (l.some((x) => x.id !== id && normalizar(x.nome) === normalizar(d.valor.nome))) return falha("Já existe um produto com esse nome.");
  Object.assign(p, d.valor, { ativo });
  return salvarLista(kv, C_PROD, l, MAX_PRODUTOS) ? certo(p) : falha("Não consegui gravar.");
}

export function excluirProduto(kv: KV, id: string): Resultado {
  const l = listarProdutos(kv);
  if (!l.some((p) => p.id === id)) return falha("Esse produto não existe mais.");
  return salvarLista(kv, C_PROD, l.filter((p) => p.id !== id), MAX_PRODUTOS) ? certo(undefined) : falha("Não consegui gravar.");
}

export function criarCupom(kv: KV, codigo: string, pct: number, max: number, ate: number): Resultado<Cupom> {
  const c = sanitizar(codigo, 16).toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (c.length < 3) return falha("O código precisa ter de 3 a 16 letras ou números.");
  if (!Number.isInteger(pct) || pct < 1 || pct > 90) return falha("O desconto vai de 1% a 90%.");
  const l = listarCupons(kv);
  if (l.length >= 30) return falha("O limite é de 30 cupons.");
  if (l.some((x) => x.codigo === c)) return falha("Já existe um cupom com esse código.");
  const cupom: Cupom = { codigo: c, pct, max: inteiro(max, 0, 1_000_000, 0), usados: 0, ate: inteiro(ate, 0, Number.MAX_SAFE_INTEGER, 0) };
  l.push(cupom);
  return salvarLista(kv, C_CUPOM, l, 30) ? certo(cupom) : falha("Não consegui gravar.");
}

export function excluirCupom(kv: KV, codigo: string): Resultado {
  const l = listarCupons(kv);
  if (!l.some((c) => c.codigo === codigo)) return falha("Esse cupom não existe mais.");
  return salvarLista(kv, C_CUPOM, l.filter((c) => c.codigo !== codigo), 30) ? certo(undefined) : falha("Não consegui gravar.");
}

/** Preço final com cupom opcional. Não consome o cupom (ver `consumirCupom`). */
export function precoFinal(kv: KV, produto: Produto, codigo: string | undefined, agora: number): Resultado<{ preco: number; cupom?: string }> {
  if (!codigo) return certo({ preco: produto.preco });
  const c = listarCupons(kv).find((x) => x.codigo === sanitizar(codigo, 16).toUpperCase());
  if (!c) return falha("Esse cupom não existe.");
  if (c.ate > 0 && agora > c.ate) return falha("Esse cupom venceu.");
  if (c.max > 0 && c.usados >= c.max) return falha("Esse cupom já foi usado o máximo de vezes.");
  const preco = produto.preco === 0 ? 0 : Math.max(1, Math.floor((produto.preco * (100 - c.pct)) / 100));
  return certo({ preco, cupom: c.codigo });
}

export function consumirCupom(kv: KV, codigo: string): void {
  const l = listarCupons(kv);
  const c = l.find((x) => x.codigo === codigo);
  if (!c) return;
  c.usados += 1;
  salvarLista(kv, C_CUPOM, l, 30);
}

export function registrarCompra(kv: KV, c: Compra): void {
  const l = lerLista<Compra>(kv, C_COMPRAS, (x): x is Compra => typeof x === "object" && x !== null && typeof (x as Compra).t === "number");
  l.push({ ...c, jogador: sanitizar(c.jogador, 32) });
  salvarLista(kv, C_COMPRAS, l, 80);
}
export const historicoCompras = (kv: KV, limite = 15): Compra[] => lerLista<Compra>(kv, C_COMPRAS, (x): x is Compra => typeof x === "object" && x !== null && typeof (x as Compra).t === "number").reverse().slice(0, limite);

/**
 * Compra feita fora do jogo (plataforma de pagamento). Só entra na fila se o identificador ainda não foi visto: a mesma notificação
 * repetida não entrega duas vezes. O JOGO nunca presume pagamento: a confirmação vem do serviço externo autenticado.
 */
export function enfileirarEntrega(kv: KV, e: Entrega): Resultado<boolean> {
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(e.id)) return falha("Identificador de entrega inválido.");
  if (!obterProduto(kv, e.produto)) return falha("Produto desconhecido.");
  const vistos = lerLista<string>(kv, C_ENTREGUES, (x): x is string => typeof x === "string");
  if (vistos.includes(e.id)) return certo(false);
  vistos.push(e.id);
  salvarLista(kv, C_ENTREGUES, vistos, 300);
  const fila = lerLista<Entrega>(kv, C_PENDENTES, (x): x is Entrega => typeof x === "object" && x !== null && typeof (x as Entrega).id === "string");
  fila.push({ id: e.id, jogador: sanitizar(e.jogador, 32), produto: e.produto });
  salvarLista(kv, C_PENDENTES, fila, 100);
  return certo(true);
}

export const entregasPendentes = (kv: KV): Entrega[] => lerLista<Entrega>(kv, C_PENDENTES, (x): x is Entrega => typeof x === "object" && x !== null && typeof (x as Entrega).id === "string");
export function concluirEntrega(kv: KV, id: string): void {
  salvarLista(kv, C_PENDENTES, entregasPendentes(kv).filter((e) => e.id !== id), 100);
}

