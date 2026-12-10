/**
 * Contratos públicos do ecossistema BedHost.
 *
 * Cada produto anuncia um manifesto (quem é, que versão, o que sabe fazer) por script event. Os outros produtos escutam
 * e descobrem o que está instalado pelas CAPACIDADES, nunca pelo nome do arquivo. Nenhum produto exige outro: se ninguém
 * responde, cada um segue sozinho com o que tem.
 */

/** Versão do contrato (muda só quando um campo do manifesto muda de forma incompatível). */
export const VERSAO_CONTRATO = 1;

/** Script event com que um módulo se anuncia (mensagem = manifesto em JSON). */
export const EVENTO_ANUNCIO = "bedhost:anuncio";
/** Script event para pedir que todos os módulos se anunciem de novo. */
export const EVENTO_PERGUNTA = "bedhost:quem_esta_ai";

/** Script event em que o BedPanel publica a tabela de ranks (mensagem = JSON: { ranks: [{ id, nome, cor, glyph, prefixo }], padrao }). Quem formata chat ou placar usa isto. */
export const EVENTO_RANKS_TABELA = "bedhost:ranks_tabela";
/** Cada jogador carrega a tag `bedhost:rank:<id do rank>` (só se escolheram um rank; sem tag vale o rank padrão da tabela). */
export const TAG_RANK = "bedhost:rank:";

/** Script event em que o BedPanel publica os clãs (mensagem = JSON: { [id]: { tag, cor, nome } }). Cada jogador em clã carrega a tag `bedhost:cla:<id>`. */
export const EVENTO_CLAS_TABELA = "bedhost:clas_tabela";
export const TAG_CLA = "bedhost:cla:";

/** BedPanel -> BedChat: silenciar (mensagem = JSON { id, nome, minutos, por }; minutos 0 = tirar o silêncio). */
export const EVENTO_CHAT_MUTAR = "bedhost:chat_mutar";
/** BedPanel -> BedChat: abre a tela de configuração do chat para o jogador (mensagem = ID do jogador). */
export const EVENTO_CHAT_CONFIG = "bedhost:chat_config";
/** BedChat -> BedBridge: mensagem de chat do jogo (mensagem = JSON { jogador, rank, texto, canal }). */
export const EVENTO_CHAT_MSG = "bedhost:chat_msg";
/** BedBridge -> BedChat: mensagem vinda do Discord (mensagem = JSON { autor, texto }). */
export const EVENTO_DISCORD_MSG = "bedhost:discord_msg";
/** BedPanel/BedChat -> BedBridge: evento do jogo para o Discord (mensagem = JSON { tipo, texto }; tipo: entrou, saiu, morte, evento, staff, aviso). */
export const EVENTO_PONTE_EVENTO = "bedhost:ponte_evento";
/** BedBridge -> BedPanel: estado da ponte (mensagem = JSON { ok, latenciaMs, erro, discord, ultimaTroca }). */
export const EVENTO_PONTE_STATUS = "bedhost:ponte_status";
/** BedBridge -> BedPanel: pagamento confirmado fora do jogo (mensagem = JSON { id, jogador, produto }). */
export const EVENTO_ENTREGA = "bedhost:entrega";
/** BedPanel -> BedBridge: a entrega foi gravada na fila do painel (ou recusada de vez). Só então a ponte confirma ao serviço. Corpo: {"id","ok"}. */
export const EVENTO_ENTREGA_OK = "bedhost:entrega_ok";
/** BedChat -> BedPanel: configuração atual para o painel mostrar (mensagem = JSON { para: ID do jogador, config }). */
export const EVENTO_CHAT_CONFIG_ATUAL = "bedhost:chat_config_atual";
/** BedPanel -> BedChat: nova configuração (mensagem = JSON { por: nome, config }). O BedChat valida tudo de novo. */
export const EVENTO_CHAT_CONFIG_NOVA = "bedhost:chat_config_nova";
/** BedPanel -> BedChat: pede o histórico recente (mensagem = ID do jogador que vai ler). */
export const EVENTO_CHAT_HISTORICO = "bedhost:chat_historico";
/** BedChat -> BedPanel: histórico (mensagem = JSON { para, itens: [{ t, jogador, canal, texto }] }). */
export const EVENTO_CHAT_HISTORICO_RES = "bedhost:chat_historico_res";
/** BedChat -> BedPanel: estado do chat (mensagem = JSON { ativo, silenciados }). */
export const EVENTO_CHAT_STATUS = "bedhost:chat_status";

/** BedBridge -> BedNet: pedido de rede em partes (mensagem = JSON ParteRede com rota/metodo na 1ª parte). */
export const EVENTO_HTTP_REQ = "bedhost:http_req";
/** BedNet -> BedBridge: resposta em partes (mensagem = JSON ParteRede com status/erro/ms). */
export const EVENTO_HTTP_RES = "bedhost:http_res";

/** Só estas rotas do serviço BedBridge podem ser chamadas pelo BedNet (nunca um caminho montado a partir de texto externo). */
export const ROTAS_REDE = { saude: "/mc/saude", eventos: "/mc/eventos", pendentes: "/mc/pendentes", ack: "/mc/ack" } as const;
export type RotaRede = (typeof ROTAS_REDE)[keyof typeof ROTAS_REDE];
export const rotaRedeValida = (c: unknown): c is RotaRede => typeof c === "string" && (Object.values(ROTAS_REDE) as string[]).includes(c);

/**
 * Um script event carrega pouco texto (cerca de 2 mil caracteres), então pedidos e respostas de rede viajam em partes:
 * { id, i (0..n-1), n, c (pedaço do texto) } e, conforme o sentido, rota/metodo (pedido) ou status/erro/ms (resposta).
 */
export interface ParteRede {
  id: string;
  i: number;
  n: number;
  c: string;
  rota?: string;
  metodo?: string;
  status?: number;
  erro?: string;
  ms?: number;
}

/** Tamanho máximo do pedaço de texto por parte (o JSON da parte fica bem abaixo do limite mesmo com aspas escapadas). */
export const TAMANHO_PARTE = 600;
/** Máximo de partes de uma mensagem (~120 mil caracteres): acima disso é recusada. */
export const MAX_PARTES = 200;
export const RE_ID_REDE = /^[A-Za-z0-9_-]{4,40}$/;

/** Corta o texto em partes. Texto vazio vira uma parte vazia (a resposta "sem corpo" também precisa chegar). */
export function partirTexto(id: string, texto: string, extra: Partial<ParteRede> = {}): ParteRede[] {
  const n = Math.max(1, Math.ceil(texto.length / TAMANHO_PARTE));
  const partes: ParteRede[] = [];
  for (let i = 0; i < n; i++) partes.push({ id, i, n, c: texto.slice(i * TAMANHO_PARTE, (i + 1) * TAMANHO_PARTE), ...(i === 0 ? extra : {}) });
  return partes;
}

/** Valida uma parte recebida (vem de fora: nada é confiado). */
export function lerParte(texto: string): ParteRede | undefined {
  let d: unknown;
  try {
    d = JSON.parse(texto);
  } catch {
    return undefined;
  }
  if (typeof d !== "object" || d === null) return undefined;
  const o = d as Record<string, unknown>;
  if (typeof o.id !== "string" || !RE_ID_REDE.test(o.id)) return undefined;
  if (!Number.isInteger(o.n) || !Number.isInteger(o.i)) return undefined;
  const n = o.n as number;
  const i = o.i as number;
  if (n < 1 || n > MAX_PARTES || i < 0 || i >= n || typeof o.c !== "string" || o.c.length > TAMANHO_PARTE * 2) return undefined;
  const p: ParteRede = { id: o.id, i, n, c: o.c };
  if (typeof o.rota === "string") p.rota = o.rota;
  if (typeof o.metodo === "string") p.metodo = o.metodo;
  if (typeof o.status === "number" && Number.isFinite(o.status)) p.status = o.status;
  if (typeof o.erro === "string") p.erro = o.erro.slice(0, 300);
  if (typeof o.ms === "number" && Number.isFinite(o.ms)) p.ms = o.ms;
  return p;
}

/** Sufixo do evento que carrega uma mensagem grande em partes (ex.: "bedhost:ranks_tabela_p"). */
export const SUFIXO_PARTES = "_p";
/** Até este tamanho a mensagem vai inteira, no evento de sempre. */
export const LIMITE_DIRETO = 1400;
let sequenciaGrande = 0;

/** Envia `texto` por script event; se for grande, divide em partes (o receptor junta com ReceptorGrande). */
export function enviarGrande(enviar: (id: string, mensagem: string) => void, agendar: (fn: () => void, ticks: number) => void, evento: string, texto: string): void {
  if (texto.length <= LIMITE_DIRETO) {
    enviar(evento, texto);
    return;
  }
  const id = `g${(Date.now() % 1_000_000_000).toString(36)}${(sequenciaGrande++).toString(36)}`;
  partirTexto(id, texto, { rota: evento }).forEach((p, k) => agendar(() => enviar(evento + SUFIXO_PARTES, JSON.stringify(p)), 1 + k));
}

/** Lado que recebe: eventos comuns passam direto; partes são juntadas e entregues como o evento original. */
export class ReceptorGrande {
  private readonly remontador = new Remontador();
  normalizar(id: string, mensagem: string, agora: number): { id: string; message: string } | undefined {
    if (!id.endsWith(SUFIXO_PARTES)) return { id, message: mensagem };
    const parte = lerParte(mensagem);
    if (!parte) return undefined;
    const m = this.remontador.receber(parte, agora);
    return m?.rota ? { id: m.rota, message: m.texto } : undefined;
  }
}

export interface MensagemRede {
  id: string;
  texto: string;
  rota?: string;
  metodo?: string;
  status?: number;
  erro?: string;
  ms?: number;
}

/** Junta as partes (em qualquer ordem, com repetição) até a mensagem ficar completa. Pura: o tempo vem de fora. */
export class Remontador {
  private readonly abertas = new Map<string, { n: number; partes: Map<number, string>; meta: Partial<ParteRede>; desde: number }>();
  constructor(private readonly validadeMs = 30_000, private readonly maxAbertas = 20) {}

  /** Devolve a mensagem quando a última parte chega; senão undefined. */
  receber(parte: ParteRede, agora: number): MensagemRede | undefined {
    this.limpar(agora);
    let a = this.abertas.get(parte.id);
    if (a && a.n !== parte.n) {
      this.abertas.delete(parte.id);
      a = undefined;
    }
    if (!a) {
      if (this.abertas.size >= this.maxAbertas) return undefined;
      a = { n: parte.n, partes: new Map(), meta: {}, desde: agora };
      this.abertas.set(parte.id, a);
    }
    a.partes.set(parte.i, parte.c);
    if (parte.i === 0) a.meta = { rota: parte.rota, metodo: parte.metodo, status: parte.status, erro: parte.erro, ms: parte.ms };
    if (a.partes.size < a.n) return undefined;
    this.abertas.delete(parte.id);
    let texto = "";
    for (let i = 0; i < a.n; i++) texto += a.partes.get(i) ?? "";
    return { id: parte.id, texto, ...a.meta };
  }

  limpar(agora: number): void {
    for (const [id, a] of this.abertas) if (agora - a.desde > this.validadeMs) this.abertas.delete(id);
  }

  get emAndamento(): number {
    return this.abertas.size;
  }
}

export interface ManifestoModulo {
  /** Identificador estável: letras minúsculas, números e "-". Ex.: "bedpanel". */
  id: string;
  /** Nome para mostrar. */
  nome: string;
  /** Versão do módulo (semver). */
  versao: string;
  /** Versão do contrato que o módulo fala. */
  contrato: number;
  /** O que o módulo oferece. Formato "area.recurso". Ex.: "panel.administration". */
  capacidades: string[];
  /** Capacidades de outros módulos que ele usa SE existirem (nunca obrigatórias). */
  integracoesOpcionais: string[];
}

const RE_ID = /^[a-z][a-z0-9-]{1,31}$/;
const RE_CAPACIDADE = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9-]*)+$/;
const RE_SEMVER = /^\d+\.\d+\.\d+$/;

function listaDeTextos(v: unknown, valido: (s: string) => boolean, max: number): string[] | undefined {
  if (!Array.isArray(v) || v.length > max) return undefined;
  const saida: string[] = [];
  for (const item of v) {
    if (typeof item !== "string" || !valido(item)) return undefined;
    saida.push(item);
  }
  return saida;
}

/** Valida um manifesto recebido de fora (nunca confie no que chega por script event). Devolve undefined se estiver inválido. */
export function lerManifesto(texto: string): ManifestoModulo | undefined {
  if (typeof texto !== "string" || texto.length > 4000) return undefined;
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return undefined;
  }
  if (typeof bruto !== "object" || bruto === null) return undefined;
  const m = bruto as Record<string, unknown>;
  if (typeof m.id !== "string" || !RE_ID.test(m.id)) return undefined;
  if (typeof m.nome !== "string" || m.nome.length < 1 || m.nome.length > 40) return undefined;
  if (typeof m.versao !== "string" || !RE_SEMVER.test(m.versao)) return undefined;
  if (!Number.isInteger(m.contrato)) return undefined;
  const capacidades = listaDeTextos(m.capacidades, (s) => RE_CAPACIDADE.test(s), 40);
  const opcionais = listaDeTextos(m.integracoesOpcionais, (s) => RE_CAPACIDADE.test(s), 40);
  if (!capacidades || !opcionais) return undefined;
  return { id: m.id, nome: m.nome, versao: m.versao, contrato: m.contrato as number, capacidades, integracoesOpcionais: opcionais };
}

/** Um módulo com contrato mais novo que o nosso pode ter campos que não entendemos: não integramos, só listamos. */
export function contratoCompativel(m: ManifestoModulo): boolean {
  return m.contrato <= VERSAO_CONTRATO;
}

/** Registro dos módulos vistos. Pura: não conhece o jogo. */
export class RegistroDeModulos {
  private readonly modulos = new Map<string, ManifestoModulo>();

  /** Guarda o manifesto (o mais recente de cada id vale). Devolve false se o texto era inválido. */
  registrar(texto: string): boolean {
    const m = lerManifesto(texto);
    if (!m) return false;
    this.modulos.set(m.id, m);
    return true;
  }

  listar(): ManifestoModulo[] {
    return [...this.modulos.values()].sort((a, b) => a.id.localeCompare(b.id));
  }

  /** Alguém oferece esta capacidade (e fala um contrato que entendemos)? */
  temCapacidade(capacidade: string): boolean {
    return this.listar().some((m) => contratoCompativel(m) && m.capacidades.includes(capacidade));
  }

  limpar(): void {
    this.modulos.clear();
  }
}
