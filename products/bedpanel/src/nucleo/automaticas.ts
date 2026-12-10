import type { KV } from "./armazenamento.ts";
import { certo, falha, idLivre, inteiro, lerLista, lerObjeto, salvarLista, salvarObjeto, slug, type Resultado } from "./comum.ts";
import { sanitizar } from "./texto.ts";

/** Mensagem que o servidor repete sozinho. */
export interface MensagemAuto {
  id: string;
  texto: string;
  /** Intervalo em minutos (mínimo 5: sem encher o chat). */
  minutos: number;
  ativa: boolean;
}
export const MIN_INTERVALO = 5;
export const MAX_MENSAGENS = 12;
const CHAVE = "bp:ma";
const CHAVE_BOASVINDAS = "bp:bv";

const valida = (x: unknown): x is MensagemAuto => typeof x === "object" && x !== null && typeof (x as MensagemAuto).texto === "string" && typeof (x as MensagemAuto).minutos === "number";
export const listar = (kv: KV): MensagemAuto[] => lerLista(kv, CHAVE, valida);

export function criar(kv: KV, texto: string, minutos: number): Resultado<MensagemAuto> {
  const t = sanitizar(texto, 200);
  if (t.length < 3) return falha("Escreva pelo menos 3 letras.");
  const l = listar(kv);
  if (l.length >= MAX_MENSAGENS) return falha(`O limite é de ${MAX_MENSAGENS} mensagens.`);
  const m: MensagemAuto = { id: idLivre(l.map((x) => x.id), slug(t, 12)), texto: t, minutos: inteiro(minutos, MIN_INTERVALO, 1440, 30), ativa: true };
  l.push(m);
  return salvarLista(kv, CHAVE, l, MAX_MENSAGENS) ? certo(m) : falha("Não consegui gravar.");
}

export function alternar(kv: KV, id: string): Resultado {
  const l = listar(kv);
  const m = l.find((x) => x.id === id);
  if (!m) return falha("Essa mensagem não existe mais.");
  m.ativa = !m.ativa;
  return salvarLista(kv, CHAVE, l, MAX_MENSAGENS) ? certo(undefined) : falha("Não consegui gravar.");
}

export function excluir(kv: KV, id: string): Resultado {
  const l = listar(kv);
  if (!l.some((x) => x.id === id)) return falha("Essa mensagem não existe mais.");
  return salvarLista(kv, CHAVE, l.filter((x) => x.id !== id), MAX_MENSAGENS) ? certo(undefined) : falha("Não consegui gravar.");
}

/** Quais mensagens estão no horário, dado o último envio de cada uma (memória do jogo). Devolve os ids a enviar. */
export function vencidas(lista: MensagemAuto[], ultimoEnvio: ReadonlyMap<string, number>, agora: number): string[] {
  return lista.filter((m) => m.ativa && agora - (ultimoEnvio.get(m.id) ?? 0) >= m.minutos * 60000).map((m) => m.id);
}

export interface BoasVindas {
  ativa: boolean;
  /** Pode usar {jogador}. */
  texto: string;
}
export const boasVindasPadrao = (): BoasVindas => ({ ativa: true, texto: "Bem-vindo(a), {jogador}! Use /bedhost:menu para ver Zaps, kits e mais." });
export function lerBoasVindas(kv: KV): BoasVindas {
  const b = lerObjeto(kv, CHAVE_BOASVINDAS, boasVindasPadrao);
  return { ativa: b.ativa !== false, texto: sanitizar(b.texto, 200) || boasVindasPadrao().texto };
}
export function gravarBoasVindas(kv: KV, b: BoasVindas): Resultado {
  const texto = sanitizar(b.texto, 200);
  if (texto.length < 3) return falha("Escreva pelo menos 3 letras.");
  return salvarObjeto(kv, CHAVE_BOASVINDAS, { ativa: b.ativa, texto }) ? certo(undefined) : falha("Não consegui gravar.");
}
export const aplicarBoasVindas = (texto: string, jogador: string): string => texto.replaceAll("{jogador}", jogador);
