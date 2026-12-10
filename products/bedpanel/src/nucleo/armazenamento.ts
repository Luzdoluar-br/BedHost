/**
 * Armazenamento chave/valor. O núcleo só conhece esta interface: no jogo ela vira propriedades dinâmicas do mundo
 * (ver jogo/kv_mundo.ts) e nos testes vira um Map em memória.
 */
export interface KV {
  get(chave: string): string | undefined;
  set(chave: string, valor: string): void;
  delete(chave: string): void;
  /** Todas as chaves que começam com o prefixo. */
  chaves(prefixo: string): string[];
}

export class MemoriaKV implements KV {
  readonly dados = new Map<string, string>();
  get(chave: string): string | undefined {
    return this.dados.get(chave);
  }
  set(chave: string, valor: string): void {
    this.dados.set(chave, valor);
  }
  delete(chave: string): void {
    this.dados.delete(chave);
  }
  chaves(prefixo: string): string[] {
    return [...this.dados.keys()].filter((k) => k.startsWith(prefixo));
  }
}

/** Limite de uma propriedade de texto do Minecraft é de 32767; deixamos folga. */
export const LIMITE_VALOR = 30000;

/** Formato gravado: { v: versão do formato, d: dados }. Permite migrar dados antigos sem perder nada. */
interface Envelope<T> {
  v: number;
  d: T;
}

export type Migracao = (antigo: unknown) => unknown;

/**
 * Lê um valor versionado. Se não existe ou está corrompido devolve `padrao()`.
 * `migracoes[n]` converte do formato n para o n+1 e é aplicada em cadeia até `versaoAtual`.
 * Um valor de versão MAIS NOVA que a do código (rollback de versão) é devolvido sem mexer, para nunca destruir dados.
 */
export function ler<T>(kv: KV, chave: string, versaoAtual: number, padrao: () => T, migracoes: Record<number, Migracao> = {}): T {
  const bruto = kv.get(chave);
  if (bruto === undefined) return padrao();
  let env: Envelope<unknown>;
  try {
    const p = JSON.parse(bruto) as unknown;
    if (typeof p !== "object" || p === null || typeof (p as Envelope<unknown>).v !== "number") return padrao();
    env = p as Envelope<unknown>;
  } catch {
    return padrao();
  }
  let { v, d } = env;
  while (v < versaoAtual) {
    const passo = migracoes[v];
    if (!passo) return padrao();
    d = passo(d);
    v += 1;
  }
  return d as T;
}

/** Grava um valor versionado. Recusa o que não cabe (devolve false) em vez de gravar cortado e corromper. */
export function gravar<T>(kv: KV, chave: string, versaoAtual: number, dados: T): boolean {
  const texto = JSON.stringify({ v: versaoAtual, d: dados } satisfies Envelope<T>);
  if (texto.length > LIMITE_VALOR) return false;
  kv.set(chave, texto);
  return true;
}
