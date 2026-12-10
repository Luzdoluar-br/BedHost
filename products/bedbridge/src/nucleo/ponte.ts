/** Lógica do BedBridge sem tocar no jogo nem na rede: fila de saída, validação do que o serviço devolve, deduplicação e diagnóstico. */
import { sanitizar } from "../../../bedpanel/src/nucleo/texto.ts";

/** Só estas rotas do serviço são chamadas. O pack nunca monta um caminho a partir de texto vindo de fora. */
export const ROTAS = { saude: "/mc/saude", eventos: "/mc/eventos", pendentes: "/mc/pendentes", ack: "/mc/ack" } as const;
export type Rota = (typeof ROTAS)[keyof typeof ROTAS];
export const caminhoValido = (c: string): c is Rota => (Object.values(ROTAS) as string[]).includes(c);

export interface ItemSaida {
  tipo: string;
  jogador?: string;
  rank?: string;
  texto: string;
  canal?: string;
  t: number;
}

export const TIPOS_EVENTO = ["chat", "entrou", "saiu", "morte", "evento", "staff", "aviso"] as const;

/** Fila de saída com limite: se o serviço ficar fora do ar não enche a memória (descarta os mais antigos). */
export class FilaSaida {
  private itens: ItemSaida[] = [];
  descartados = 0;
  constructor(private readonly maximo = 200) {}

  empurrar(i: ItemSaida): void {
    this.itens.push({ ...i, texto: sanitizar(i.texto, 400), jogador: i.jogador ? sanitizar(i.jogador, 32) : undefined, rank: i.rank ? sanitizar(i.rank, 24) : undefined });
    while (this.itens.length > this.maximo) {
      this.itens.shift();
      this.descartados++;
    }
  }
  /** Retira até `n` itens para enviar. Se o envio falhar, devolva com `devolver`. */
  tirar(n: number): ItemSaida[] {
    return this.itens.splice(0, n);
  }
  devolver(itens: ItemSaida[]): void {
    this.itens.unshift(...itens);
    while (this.itens.length > this.maximo) {
      this.itens.pop();
      this.descartados++;
    }
  }
  get tamanho(): number {
    return this.itens.length;
  }
}

/** Converte a mensagem de um script event em item de saída (ou undefined se estiver malformada). */
export function itemDeEvento(tipoPadrao: string, mensagem: string, t: number): ItemSaida | undefined {
  try {
    const d = JSON.parse(mensagem) as Record<string, unknown>;
    const texto = sanitizar(d.texto, 400);
    if (!texto) return undefined;
    const tipo = typeof d.tipo === "string" && (TIPOS_EVENTO as readonly string[]).includes(d.tipo) ? d.tipo : tipoPadrao;
    return { tipo, jogador: typeof d.jogador === "string" ? d.jogador : undefined, rank: typeof d.rank === "string" ? d.rank : undefined, texto, canal: typeof d.canal === "string" ? d.canal : undefined, t };
  } catch {
    return undefined;
  }
}

export interface Pendentes {
  mensagens: { id: string; autor: string; texto: string }[];
  entregas: { id: string; jogador: string; produto: string }[];
  discord: boolean;
}

const RE_ID = /^[A-Za-z0-9_.:-]{1,64}$/;
/** Id de entrega (pagamento): o mesmo formato que o serviço e o BedPanel aceitam. */
const RE_ID_ENTREGA = /^[A-Za-z0-9_-]{4,64}$/;

/** Valida a resposta do serviço: nunca confia no formato. Itens inválidos são ignorados, não derrubam o resto. */
export function validarPendentes(corpo: string): Pendentes | undefined {
  let d: unknown;
  try {
    d = JSON.parse(corpo);
  } catch {
    return undefined;
  }
  if (typeof d !== "object" || d === null) return undefined;
  const o = d as Record<string, unknown>;
  const mensagens: Pendentes["mensagens"] = [];
  for (const m of Array.isArray(o.mensagens) ? o.mensagens.slice(0, 50) : []) {
    const x = m as Record<string, unknown>;
    const autor = sanitizar(x?.autor, 32);
    const texto = sanitizar(x?.texto, 256);
    if (typeof x?.id === "string" && RE_ID.test(x.id) && autor && texto) mensagens.push({ id: x.id, autor, texto });
  }
  const entregas: Pendentes["entregas"] = [];
  for (const e of Array.isArray(o.entregas) ? o.entregas.slice(0, 50) : []) {
    const x = e as Record<string, unknown>;
    const jogador = sanitizar(x?.jogador, 32);
    if (typeof x?.id === "string" && RE_ID_ENTREGA.test(x.id) && typeof x.produto === "string" && RE_ID.test(x.produto) && jogador) entregas.push({ id: x.id, jogador, produto: x.produto });
  }
  return { mensagens, entregas, discord: o.discord === true };
}

/** Lembra os últimos ids vistos: se o ack falhar e o serviço reenviar, não entregamos duas vezes. */
export class Deduplicador {
  private readonly vistos: string[] = [];
  private readonly set = new Set<string>();
  constructor(private readonly maximo = 500) {}
  /** true se é a primeira vez que o id aparece. */
  novo(id: string): boolean {
    if (this.set.has(id)) return false;
    this.set.add(id);
    this.vistos.push(id);
    if (this.vistos.length > this.maximo) this.set.delete(this.vistos.shift() as string);
    return true;
  }
}

/** Texto curto e claro para o painel mostrar. */
export function interpretarFalha(status: number, erro?: string): string {
  if (erro === "sem_configuracao") return "Faltam bridge_url e bridge_auth na configuração do servidor.";
  if (status === 401 || status === 403) return "O serviço recusou o token (autenticação).";
  if (status === 404) return "Endereço do serviço errado (404).";
  if (status >= 500) return `O serviço respondeu com erro ${status}.`;
  if (status === 0) return "Sem conexão com o serviço (offline, endereço errado ou permissão de rede faltando).";
  return `Resposta inesperada (${status}).`;
}
