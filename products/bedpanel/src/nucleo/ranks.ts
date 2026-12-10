import { LIMITE_VALOR, gravar, ler, type KV } from "./armazenamento.ts";
import { idValido } from "./banimentos.ts";
import { GLYPHS, caractereDoGlyph } from "./glyphs.ts";
import { normalizar, sanitizar } from "./texto.ts";

/**
 * Rank: cargo VISUAL e de benefícios do servidor (Dono, VIP, Jogador...). Não dá permissão no painel: isso continua sendo o cargo da equipe
 * (Ajudante...Dono). Um jogador tem no máximo um rank; sem rank escolhido ele usa o rank padrão.
 */
export interface Rank {
  id: string;
  nome: string;
  /** Código de cor do Minecraft (um caractere, ex.: "6"). */
  cor: string;
  /** Posição na lista GLYPHS, ou null para nenhum. */
  glyph: number | null;
  /** Placa com o nome do cargo desenhada em pixel art (posição na lista GLYPHS), ou null para usar o nome em texto. */
  placa: number | null;
  /** Texto curto antes do nome, ex.: "[VIP]". */
  prefixo: string;
}

export const CORES = [
  { codigo: "0", nome: "Preto" },
  { codigo: "1", nome: "Azul escuro" },
  { codigo: "2", nome: "Verde escuro" },
  { codigo: "3", nome: "Ciano escuro" },
  { codigo: "4", nome: "Vermelho escuro" },
  { codigo: "5", nome: "Roxo" },
  { codigo: "6", nome: "Dourado" },
  { codigo: "7", nome: "Cinza" },
  { codigo: "8", nome: "Cinza escuro" },
  { codigo: "9", nome: "Azul" },
  { codigo: "a", nome: "Verde" },
  { codigo: "b", nome: "Ciano" },
  { codigo: "c", nome: "Vermelho" },
  { codigo: "d", nome: "Rosa" },
  { codigo: "e", nome: "Amarelo" },
  { codigo: "f", nome: "Branco" },
] as const;

const CODIGOS = new Set<string>(CORES.map((c) => c.codigo));
export const MAX_RANKS = 30;
export const ID_PADRAO = "jogador";

const CHAVE = "bp:rk";
const PREFIXO_JOGADOR = "bp:rj:";
const VERSAO = 1;
const iconeDe = (nome: (typeof GLYPHS)[number]): number => GLYPHS.indexOf(nome);

/** Ranks de exemplo (editáveis e apagáveis, menos o padrão). Do mais alto para o mais baixo. */
export function ranksIniciais(): Rank[] {
  return [
    { id: "dono", nome: "Dono", cor: "6", glyph: iconeDe("icoroa"), placa: iconeDe("dono"), prefixo: "" },
    { id: "ceo", nome: "CEO", cor: "9", glyph: iconeDe("idiamante"), placa: iconeDe("ceo"), prefixo: "" },
    { id: "diretor", nome: "Diretor", cor: "5", glyph: iconeDe("iestrela"), placa: iconeDe("dir"), prefixo: "" },
    { id: "administrador", nome: "Administrador", cor: "c", glyph: iconeDe("iescudo"), placa: iconeDe("adm"), prefixo: "" },
    { id: "moderador", nome: "Moderador", cor: "b", glyph: iconeDe("imartelo"), placa: iconeDe("mod"), prefixo: "" },
    { id: "ajudante", nome: "Ajudante", cor: "a", glyph: iconeDe("icoracao"), placa: iconeDe("ajud"), prefixo: "" },
    { id: "vip", nome: "VIP", cor: "e", glyph: iconeDe("iouro"), placa: iconeDe("vip"), prefixo: "" },
    { ...PADRAO },
  ];
}

/** Rank que todo mundo tem (id interno "jogador", nome "Membro", espada azul). */
const PADRAO: Rank = { id: ID_PADRAO, nome: "Membro", cor: "9", glyph: GLYPHS.indexOf("iespada"), placa: GLYPHS.indexOf("membro"), prefixo: "" };

/** Ranks de exemplo da versão anterior (etiquetas de texto): se o dono nunca mexeu neles, passam para os símbolos novos. */
const ANTIGOS: Record<string, { nome: string; glyph: string; novo: string }> = {
  dono: { nome: "Dono", glyph: "dono", novo: "icoroa" },
  ceo: { nome: "CEO", glyph: "ceo", novo: "idiamante" },
  diretor: { nome: "Diretor", glyph: "dir", novo: "iestrela" },
  administrador: { nome: "Administrador", glyph: "adm", novo: "iescudo" },
  moderador: { nome: "Moderador", glyph: "mod", novo: "imartelo" },
  ajudante: { nome: "Ajudante", glyph: "ajud", novo: "icoracao" },
  vip: { nome: "VIP", glyph: "vip", novo: "iouro" },
};
function atualizarExemplos(lista: Rank[]): Rank[] {
  return lista.map((bruto) => {
    const r: Rank = { ...bruto, placa: bruto.placa ?? null }; // rank salvo antes das placas
    if (r.id === ID_PADRAO && r.nome === "Jogador" && r.glyph === null && r.cor === "f" && r.prefixo === "") return { ...PADRAO };
    if (r.id === ID_PADRAO && r.nome === "Membro" && r.placa === null && r.prefixo === "") return { ...r, placa: PADRAO.placa };
    const a = ANTIGOS[r.id];
    if (!a || r.nome !== a.nome || r.prefixo !== "" || r.placa !== null) return r;
    const rotulo = GLYPHS.indexOf(a.glyph as (typeof GLYPHS)[number]);
    const simbolo = GLYPHS.indexOf(a.novo as (typeof GLYPHS)[number]);
    // exemplo que o dono não mexeu: etiqueta de texto antiga ou símbolo novo -> símbolo + placa
    return r.glyph === rotulo || r.glyph === simbolo ? { ...r, glyph: simbolo, placa: rotulo } : r;
  });
}

const indiceOuNulo = (v: unknown): boolean => v === null || (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < GLYPHS.length);

function rankValido(r: unknown): r is Rank {
  if (typeof r !== "object" || r === null) return false;
  const x = r as Record<string, unknown>;
  return (
    typeof x.id === "string" && /^[a-z0-9-]{1,24}$/.test(x.id) && typeof x.nome === "string" && x.nome.length > 0 && typeof x.cor === "string" && CODIGOS.has(x.cor) &&
    indiceOuNulo(x.glyph) && (x.placa === undefined || indiceOuNulo(x.placa)) && typeof x.prefixo === "string"
  );
}

/** Lista na ordem de hierarquia (primeiro = mais alto). Sem nada gravado devolve os exemplos; o rank padrão sempre existe. */
export function listar(kv: KV): Rank[] {
  const bruto = ler<unknown>(kv, CHAVE, VERSAO, () => undefined);
  let lista = Array.isArray(bruto) ? atualizarExemplos(bruto.filter(rankValido)) : ranksIniciais();
  if (!lista.some((r) => r.id === ID_PADRAO)) lista = [...lista, { ...PADRAO }];
  return lista;
}

const salvar = (kv: KV, lista: Rank[]): boolean => lista.length <= MAX_RANKS && JSON.stringify(lista).length < LIMITE_VALOR && gravar(kv, CHAVE, VERSAO, lista);

export const obter = (kv: KV, id: string): Rank | undefined => listar(kv).find((r) => r.id === id);

export interface DadosRank {
  nome: string;
  cor: string;
  glyph: number | null;
  /** Placa do cargo (opcional). */
  placa?: number | null;
  prefixo: string;
}

export type Resultado<T = undefined> = { ok: true; valor: T } | { ok: false; motivo: string };

function limpar(d: DadosRank): Required<DadosRank> | string {
  const nome = sanitizar(d.nome, 20);
  if (nome.length < 2) return "O nome precisa ter pelo menos 2 letras.";
  if (!CODIGOS.has(d.cor)) return "Cor inválida.";
  if (d.glyph !== null && !caractereDoGlyph(d.glyph)) return "Glyph inválido.";
  const placa = d.placa ?? null;
  if (placa !== null && !caractereDoGlyph(placa)) return "Placa inválida.";
  return { nome, cor: d.cor, glyph: d.glyph, placa, prefixo: sanitizar(d.prefixo, 10) };
}

function idLivre(lista: Rank[], nome: string): string {
  const base = normalizar(nome).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 20) || "rank";
  let id = base;
  for (let i = 2; lista.some((r) => r.id === id); i++) id = `${base.slice(0, 20)}-${i}`;
  return id;
}

const nomeEmUso = (lista: Rank[], nome: string, ignorar?: string): boolean => lista.some((r) => r.id !== ignorar && normalizar(r.nome) === normalizar(nome));

/** Cria um rank abaixo de todos (o dono ajusta a posição depois). */
export function criar(kv: KV, dados: DadosRank): Resultado<Rank> {
  const d = limpar(dados);
  if (typeof d === "string") return { ok: false, motivo: d };
  const lista = listar(kv);
  if (lista.length >= MAX_RANKS) return { ok: false, motivo: `O limite é de ${MAX_RANKS} ranks.` };
  if (nomeEmUso(lista, d.nome)) return { ok: false, motivo: "Já existe um rank com esse nome." };
  const novo: Rank = { id: idLivre(lista, d.nome), ...d };
  // entra antes do rank padrão, que fica sempre por último
  const i = lista.findIndex((r) => r.id === ID_PADRAO);
  lista.splice(i < 0 ? lista.length : i, 0, novo);
  return salvar(kv, lista) ? { ok: true, valor: novo } : { ok: false, motivo: "Não consegui gravar." };
}

export function editar(kv: KV, id: string, dados: DadosRank): Resultado<Rank> {
  const d = limpar(dados);
  if (typeof d === "string") return { ok: false, motivo: d };
  const lista = listar(kv);
  const r = lista.find((x) => x.id === id);
  if (!r) return { ok: false, motivo: "Esse rank não existe mais." };
  if (nomeEmUso(lista, d.nome, id)) return { ok: false, motivo: "Já existe um rank com esse nome." };
  Object.assign(r, d);
  return salvar(kv, lista) ? { ok: true, valor: r } : { ok: false, motivo: "Não consegui gravar." };
}

export function duplicar(kv: KV, id: string): Resultado<Rank> {
  const r = obter(kv, id);
  if (!r) return { ok: false, motivo: "Esse rank não existe mais." };
  let nome = `${r.nome} 2`.slice(0, 20);
  const lista = listar(kv);
  for (let i = 3; nomeEmUso(lista, nome); i++) nome = `${r.nome.slice(0, 17)} ${i}`;
  return criar(kv, { nome, cor: r.cor, glyph: r.glyph, placa: r.placa, prefixo: r.prefixo });
}

/** Apaga um rank. Quem tinha esse rank volta ao rank padrão. O rank padrão não pode ser apagado. */
export function excluir(kv: KV, id: string): Resultado {
  if (id === ID_PADRAO) return { ok: false, motivo: "O rank padrão não pode ser apagado (ele vale para quem não tem rank)." };
  const lista = listar(kv);
  if (!lista.some((r) => r.id === id)) return { ok: false, motivo: "Esse rank não existe mais." };
  if (!salvar(kv, lista.filter((r) => r.id !== id))) return { ok: false, motivo: "Não consegui gravar." };
  for (const k of kv.chaves(PREFIXO_JOGADOR)) if (lerAtribuicao(kv.get(k))?.id === id) kv.delete(k);
  return { ok: true, valor: undefined };
}

/** Sobe (-1) ou desce (+1) um rank na hierarquia. O rank padrão fica sempre por último. */
export function mover(kv: KV, id: string, passo: -1 | 1): Resultado {
  const lista = listar(kv);
  const i = lista.findIndex((r) => r.id === id);
  if (i < 0) return { ok: false, motivo: "Esse rank não existe mais." };
  if (id === ID_PADRAO) return { ok: false, motivo: "O rank padrão fica sempre por último." };
  const j = i + passo;
  if (j < 0 || lista[j]?.id === ID_PADRAO || j >= lista.length) return { ok: false, motivo: passo < 0 ? "Já é o mais alto." : "Já é o mais baixo." };
  [lista[i], lista[j]] = [lista[j] as Rank, lista[i] as Rank];
  return salvar(kv, lista) ? { ok: true, valor: undefined } : { ok: false, motivo: "Não consegui gravar." };
}

/** Define o rank de um jogador. `rankId` null volta ao padrão. `ate` (ms) faz o rank vencer (loja/VIP com duração); sem `ate` vale para sempre. */
export function atribuir(kv: KV, jogadorId: string, rankId: string | null, ate?: number): Resultado {
  if (!idValido(jogadorId)) return { ok: false, motivo: "Jogador inválido." };
  if (rankId === null || rankId === ID_PADRAO) {
    kv.delete(PREFIXO_JOGADOR + jogadorId);
    return { ok: true, valor: undefined };
  }
  if (!obter(kv, rankId)) return { ok: false, motivo: "Esse rank não existe mais." };
  kv.set(PREFIXO_JOGADOR + jogadorId, ate !== undefined && ate > 0 ? `${rankId}|${Math.floor(ate)}` : rankId);
  return { ok: true, valor: undefined };
}

/**
 * Rank comprado (loja ou pagamento externo). Se o jogador JÁ tem esse rank, a compra soma ao que ele tem em vez de recomeçar:
 * comprar "VIP 30 dias" com 20 dias sobrando dá 50; quem tem o rank permanente não perde nada ao comprar um temporário.
 * `dias` 0 = permanente. Rank diferente do atual substitui (política simples; ver docs/VARREDURA).
 */
export function atribuirCompra(kv: KV, jogadorId: string, rankId: string, dias: number, agora: number): Resultado {
  if (!idValido(jogadorId)) return { ok: false, motivo: "Jogador inválido." };
  if (!obter(kv, rankId)) return { ok: false, motivo: "Esse rank não existe mais." };
  const DIA = 86_400_000;
  const atual = lerAtribuicao(kv.get(PREFIXO_JOGADOR + jogadorId));
  if (dias <= 0) return atribuir(kv, jogadorId, rankId);
  if (atual?.id === rankId) {
    if (atual.ate === 0) return { ok: true, valor: undefined }; // já é permanente: nada a somar
    if (atual.ate > agora) return atribuir(kv, jogadorId, rankId, atual.ate + dias * DIA);
  }
  return atribuir(kv, jogadorId, rankId, agora + dias * DIA);
}

/** Separa "id" ou "id|fim" gravado na atribuição. */
function lerAtribuicao(valor: string | undefined): { id: string; ate: number } | undefined {
  if (!valor) return undefined;
  const [id, fim] = valor.split("|");
  return id ? { id, ate: fim ? Number(fim) || 0 : 0 } : undefined;
}

/** Quando o rank do jogador vence (ms), ou 0 se é permanente ou não há rank escolhido. */
export const fimDoRank = (kv: KV, jogadorId: string): number => (idValido(jogadorId) ? (lerAtribuicao(kv.get(PREFIXO_JOGADOR + jogadorId))?.ate ?? 0) : 0);

/** Rank do jogador (nunca falha: sem rank, rank apagado ou rank vencido vale o padrão). `agora` (ms) liga a checagem de validade. */
export function rankDe(kv: KV, jogadorId: string, agora = 0): Rank {
  const lista = listar(kv);
  const a = idValido(jogadorId) ? lerAtribuicao(kv.get(PREFIXO_JOGADOR + jogadorId)) : undefined;
  const vencido = !!a && a.ate > 0 && agora > 0 && agora >= a.ate;
  return (!vencido && lista.find((r) => r.id === a?.id)) || (lista.find((r) => r.id === ID_PADRAO) as Rank);
}

/** Cargo da equipe (nível 1 a 4) -> rank que aparece para quem não tem rank escolhido. */
const RANK_DO_NIVEL: Record<number, string> = { 4: "dono", 3: "administrador", 2: "moderador", 1: "ajudante" };

/**
 * Rank que o jogador MOSTRA (chat, placa de nome, menus): o rank escolhido pela equipe; se não tem nenhum, o rank que combina com o cargo
 * dele (Dono aparece como Dono, não como Membro); se não é da equipe, o rank padrão (Membro).
 */
export function rankEfetivo(kv: KV, jogadorId: string, nivel: number, agora = 0): Rank {
  const escolhido = rankDe(kv, jogadorId, agora);
  if (escolhido.id !== ID_PADRAO) return escolhido;
  const id = RANK_DO_NIVEL[nivel];
  return (id ? obter(kv, id) : undefined) ?? escolhido;
}

/** Quantos jogadores têm cada rank escolhido (o padrão não entra: vale para todo o resto). */
export function contagens(kv: KV): Record<string, number> {
  const saida: Record<string, number> = {};
  const validos = new Set(listar(kv).map((r) => r.id));
  for (const k of kv.chaves(PREFIXO_JOGADOR)) {
    const id = lerAtribuicao(kv.get(k))?.id;
    if (id && validos.has(id)) saida[id] = (saida[id] ?? 0) + 1;
  }
  return saida;
}

/** Marcador do rank, como aparece ao lado do nome: glyph (se ligado) + prefixo, na cor do rank. */
export function etiqueta(r: Rank, comGlyph: boolean): string {
  const g = comGlyph ? caractereDoGlyph(r.glyph) : "";
  return `${g ? `§f${g}§r ` : ""}${r.prefixo ? `§${r.cor}${r.prefixo}§r ` : ""}`.trim();
}

/** Nome para a placa sobre a cabeça: "<glyph> <prefixo> <Nome>" na cor do rank. */
export function nomeNaPlaca(r: Rank, nomeJogador: string, comGlyph: boolean): string {
  const e = etiqueta(r, comGlyph);
  return `${e ? `${e} ` : ""}§${r.cor}${nomeJogador}§r`;
}

/** Tabela pública dos ranks, enviada a outros módulos (BedChat) por script event. Só dados de exibição. */
export function tabelaPublica(kv: KV, comGlyph = true): { ranks: { id: string; nome: string; cor: string; glyph: string; placa: string; prefixo: string }[]; padrao: string } {
  return { ranks: listar(kv).map((r) => ({ id: r.id, nome: r.nome, cor: r.cor, glyph: comGlyph ? caractereDoGlyph(r.glyph) : "", placa: comGlyph ? caractereDoGlyph(r.placa) : "", prefixo: r.prefixo })), padrao: ID_PADRAO };
}
