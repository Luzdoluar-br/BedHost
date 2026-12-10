import { LIMITE_VALOR, gravar, ler, type KV } from "./armazenamento.ts";

export type Resultado<T = undefined> = { ok: true; valor: T } | { ok: false; motivo: string };
export const certo = <T>(valor: T): Resultado<T> => ({ ok: true, valor });
export const falha = (motivo: string): Resultado<never> => ({ ok: false, motivo });

/** Lê uma lista versionada; itens que não passam em `valido` são descartados (dado corrompido nunca derruba o painel). */
export function lerLista<T>(kv: KV, chave: string, valido: (x: unknown) => x is T): T[] {
  const bruto = ler<unknown>(kv, chave, 1, () => []);
  return Array.isArray(bruto) ? bruto.filter(valido) : [];
}

/** Grava uma lista, descartando os mais antigos (início da lista) até caber no limite de itens e de tamanho. */
export function salvarLista<T>(kv: KV, chave: string, lista: T[], maximo: number): boolean {
  const l = lista.slice(-Math.max(1, maximo));
  while (l.length > 1 && JSON.stringify({ v: 1, d: l }).length > LIMITE_VALOR) l.shift();
  return gravar(kv, chave, 1, l);
}

export const lerObjeto = <T extends object>(kv: KV, chave: string, padrao: () => T): T => {
  const b = ler<unknown>(kv, chave, 1, () => undefined);
  return typeof b === "object" && b !== null && !Array.isArray(b) ? { ...padrao(), ...(b as T) } : padrao();
};

export const salvarObjeto = (kv: KV, chave: string, obj: object): boolean => gravar(kv, chave, 1, obj);

export const inteiro = (n: unknown, min: number, max: number, padrao: number): number =>
  typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.floor(n))) : padrao;

/** Dia do calendário (inteiro) no fuso do servidor (padrão UTC-3). */
export const numeroDoDia = (ms: number, deslocamentoHoras = -3): number => Math.floor((ms + deslocamentoHoras * 3600000) / 86400000);

/** Identificador curto e seguro a partir de um nome. */
export function slug(nome: string, max = 20): string {
  let s = nome.toLowerCase();
  try {
    s = s.normalize("NFD").replace(/[̀-ͯ]/g, "");
  } catch {
    /* sem normalize */
  }
  return s.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max) || "item";
}

export function idLivre(existentes: readonly string[], base: string): string {
  let id = base;
  for (let i = 2; existentes.includes(id); i++) id = `${base.slice(0, 18)}-${i}`;
  return id;
}

/** Limitador simples em memória: no máximo `n` usos por `janelaMs` por chave. Devolve os ms que faltam (0 = liberado). */
export class Limitador {
  private readonly usos = new Map<string, number[]>();
  constructor(
    private readonly n: number,
    private readonly janelaMs: number,
  ) {}
  usar(chave: string, agora: number): number {
    const l = (this.usos.get(chave) ?? []).filter((t) => agora - t < this.janelaMs);
    if (l.length >= this.n) {
      this.usos.set(chave, l);
      return (l[0] as number) + this.janelaMs - agora;
    }
    l.push(agora);
    this.usos.set(chave, l);
    return 0;
  }
}
