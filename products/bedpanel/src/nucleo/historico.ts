import { LIMITE_VALOR, gravar, ler, type KV } from "./armazenamento.ts";
import { idValido } from "./banimentos.ts";
import { sanitizar } from "./texto.ts";

export type TipoPunicao = "advertencia" | "expulsao" | "banimento" | "desbanimento";

export const ROTULO_PUNICAO: Record<TipoPunicao, string> = {
  advertencia: "Advertência",
  expulsao: "Expulsão",
  banimento: "Banimento",
  desbanimento: "Desbanimento",
};

export interface RegistroPunicao {
  t: number;
  tipo: TipoPunicao;
  motivo: string;
  por: string;
  /** Duração/fim do banimento (ms), quando se aplica. 0 = permanente. */
  ate?: number;
}

const PREFIXO = "bp:h:";
const VERSAO = 1;
const MAXIMO = 40;
const TIPOS = new Set<string>(["advertencia", "expulsao", "banimento", "desbanimento"]);

function lerLista(kv: KV, id: string): RegistroPunicao[] {
  const lista = ler<unknown>(kv, PREFIXO + id, VERSAO, () => []);
  return Array.isArray(lista) ? (lista as RegistroPunicao[]).filter((r) => r && typeof r.t === "number" && TIPOS.has(r.tipo)) : [];
}

export function adicionar(kv: KV, id: string, r: RegistroPunicao): boolean {
  if (!idValido(id)) return false;
  const lista = lerLista(kv, id);
  const novo: RegistroPunicao = { t: Math.floor(r.t), tipo: r.tipo, motivo: sanitizar(r.motivo, 120) || "Sem motivo informado", por: sanitizar(r.por, 32) };
  if (typeof r.ate === "number") novo.ate = Math.max(0, Math.floor(r.ate));
  lista.push(novo);
  while (lista.length > MAXIMO) lista.shift();
  while (lista.length > 1 && JSON.stringify({ v: VERSAO, d: lista }).length > LIMITE_VALOR) lista.shift();
  return gravar(kv, PREFIXO + id, VERSAO, lista);
}

/** Do mais novo para o mais antigo. */
export function listar(kv: KV, id: string): RegistroPunicao[] {
  return idValido(id) ? lerLista(kv, id).reverse() : [];
}

export function contar(kv: KV, id: string, tipo: TipoPunicao): number {
  return idValido(id) ? lerLista(kv, id).filter((r) => r.tipo === tipo).length : 0;
}
