/** Núcleo do serviço BedBridge: filas com confirmação (ack), validação de pagamentos assinados e autenticação. Sem rede nem Discord aqui. */
import { createHmac, timingSafeEqual } from "node:crypto";

export interface Config {
  porta: number;
  /** Token que o pack BedBridge manda em "Authorization: Bearer <token>". */
  tokenMc: string;
  /** Segredo compartilhado com a plataforma de pagamento (assinatura HMAC-SHA256 do corpo). */
  segredoPagamento: string;
  /** SKU da plataforma de pagamento -> id do produto da loja do BedPanel. */
  produtos: Record<string, string>;
  /** Idade máxima aceita de um webhook (anti-replay), em segundos. */
  tolerancia: number;
}

/** Comparação em tempo constante (evita adivinhar o token por tempo de resposta). */
export function igualSeguro(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function autenticado(cabecalho: string | undefined, token: string): boolean {
  if (!token || !cabecalho) return false;
  const m = /^Bearer (.+)$/.exec(cabecalho);
  return !!m && igualSeguro(m[1] as string, token);
}

export const assinar = (segredo: string, corpo: string): string => createHmac("sha256", segredo).update(corpo).digest("hex");

export function assinaturaValida(segredo: string, corpo: string, assinatura: string | undefined): boolean {
  if (!segredo || !assinatura) return false;
  return igualSeguro(assinar(segredo, corpo), assinatura.replace(/^sha256=/, "").toLowerCase());
}

export interface Pagamento {
  id: string;
  jogador: string;
  produto: string;
}

/** Mesmo formato que o BedPanel aceita para o id de uma entrega (senão o serviço aceitaria um pagamento que o jogo recusa). */
const RE_ID = /^[A-Za-z0-9_-]{4,64}$/;
const RE_JOGADOR = /^[A-Za-z0-9_ .-]{1,32}$/;

/** Corpo do webhook: { id, jogador, sku, status, criadoEm }. Só "pago" entrega; SKU desconhecido é recusado. */
export function lerPagamento(corpo: string, cfg: Config, agora: number): { ok: true; pagamento: Pagamento } | { ok: false; motivo: string } {
  let d: Record<string, unknown>;
  try {
    d = JSON.parse(corpo) as Record<string, unknown>;
  } catch {
    return { ok: false, motivo: "json_invalido" };
  }
  if (typeof d !== "object" || d === null) return { ok: false, motivo: "json_invalido" };
  if (d.status !== "pago") return { ok: false, motivo: "nao_pago" };
  if (typeof d.id !== "string" || !RE_ID.test(d.id)) return { ok: false, motivo: "id_invalido" };
  if (typeof d.jogador !== "string" || !RE_JOGADOR.test(d.jogador)) return { ok: false, motivo: "jogador_invalido" };
  const produto = typeof d.sku === "string" ? cfg.produtos[d.sku] : undefined;
  if (!produto) return { ok: false, motivo: "sku_desconhecido" };
  if (typeof d.criadoEm === "number" && Math.abs(agora - d.criadoEm) > cfg.tolerancia * 1000) return { ok: false, motivo: "fora_do_prazo" };
  return { ok: true, pagamento: { id: d.id, jogador: d.jogador.trim(), produto } };
}

// ------------------------------------------------------------------ filas
export interface MensagemDiscord {
  id: string;
  autor: string;
  texto: string;
}

/** Fila com "entregue ao menos uma vez": o item fica até o pack confirmar (ack). Pagamentos repetidos pelo mesmo id não duplicam. */
export class Filas {
  private mensagens: MensagemDiscord[] = [];
  private entregas = new Map<string, Pagamento>();
  /** Ids de pagamento já aceitos (mesmo depois do ack): impede entregar duas vezes se a plataforma reenviar o webhook. */
  private pagamentosVistos = new Set<string>();
  private seq = 0;
  private static readonly MAX_VISTOS = 5000;

  /** `aoMudar` é chamado quando as entregas mudam (para gravar em disco: pagamento nunca pode se perder num reinício). */
  constructor(
    private readonly maxMensagens = 100,
    private readonly aoMudar?: () => void,
  ) {}

  /** Estado que precisa sobreviver a um reinício: entregas esperando confirmação e ids de pagamento já aceitos. */
  exportar(): { entregas: Pagamento[]; vistos: string[] } {
    return { entregas: [...this.entregas.values()], vistos: [...this.pagamentosVistos] };
  }

  restaurar(d: unknown): void {
    if (typeof d !== "object" || d === null) return;
    const o = d as { entregas?: unknown; vistos?: unknown };
    for (const e of Array.isArray(o.entregas) ? o.entregas : []) {
      const x = e as Partial<Pagamento>;
      if (typeof x?.id === "string" && RE_ID.test(x.id) && typeof x.jogador === "string" && typeof x.produto === "string") this.entregas.set(x.id, { id: x.id, jogador: x.jogador, produto: x.produto });
    }
    for (const v of Array.isArray(o.vistos) ? o.vistos : []) if (typeof v === "string" && RE_ID.test(v)) this.pagamentosVistos.add(v);
    for (const id of this.entregas.keys()) this.pagamentosVistos.add(id);
  }

  empurrarMensagem(autor: string, texto: string): void {
    this.mensagens.push({ id: `d${Date.now().toString(36)}${(this.seq++).toString(36)}`, autor: autor.slice(0, 32), texto: texto.slice(0, 256) });
    while (this.mensagens.length > this.maxMensagens) this.mensagens.shift();
  }

  /** true se é um pagamento novo. */
  empurrarEntrega(p: Pagamento): boolean {
    if (this.pagamentosVistos.has(p.id)) return false;
    this.pagamentosVistos.add(p.id);
    if (this.pagamentosVistos.size > Filas.MAX_VISTOS) this.pagamentosVistos.delete(this.pagamentosVistos.values().next().value as string);
    this.entregas.set(p.id, p);
    this.aoMudar?.();
    return true;
  }

  pendentes(): { mensagens: MensagemDiscord[]; entregas: Pagamento[] } {
    return { mensagens: this.mensagens.slice(0, 50), entregas: [...this.entregas.values()].slice(0, 50) };
  }

  ack(ids: string[]): number {
    const set = new Set(ids);
    const antes = this.mensagens.length + this.entregas.size;
    this.mensagens = this.mensagens.filter((m) => !set.has(m.id));
    let mudouEntrega = false;
    for (const id of set) if (this.entregas.delete(id)) mudouEntrega = true;
    if (mudouEntrega) this.aoMudar?.();
    return antes - (this.mensagens.length + this.entregas.size);
  }
}
