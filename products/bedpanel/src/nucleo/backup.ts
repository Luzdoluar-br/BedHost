import type { KV } from "./armazenamento.ts";
import { certo, falha, lerLista, salvarLista, type Resultado } from "./comum.ts";

/**
 * Cópias de segurança dos dados do painel DENTRO do mundo (propriedades dinâmicas). Guardam as 3 últimas.
 * Não copiam o mundo (blocos): isso é com o backup da hospedagem. Antes de restaurar, o painel valida a cópia (soma de verificação)
 * e faz uma cópia automática do estado atual, para dar para desfazer.
 */
export interface InfoBackup {
  id: string;
  t: number;
  partes: number;
  tamanho: number;
  soma: string;
  rotulo: string;
}
const INDICE = "bk:i";
const PARTE = 18000;
export const MAX_BACKUPS = 3;
const PREFIXO_DADOS = "bp:";

/** Soma de verificação FNV-1a de 32 bits: detecta cópia corrompida (não é segurança contra adulteração). */
export function soma(texto: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

const infoValida = (x: unknown): x is InfoBackup => typeof x === "object" && x !== null && typeof (x as InfoBackup).id === "string" && typeof (x as InfoBackup).partes === "number";
/** Da mais nova para a mais antiga. */
export const listar = (kv: KV): InfoBackup[] => lerLista(kv, INDICE, infoValida).reverse();

function fotografia(kv: KV): string {
  const dados: Record<string, string> = {};
  for (const k of kv.chaves(PREFIXO_DADOS)) {
    const v = kv.get(k);
    if (v !== undefined) dados[k] = v;
  }
  return JSON.stringify({ v: 1, dados });
}

export function criar(kv: KV, agora: number, rotulo = "Manual"): Resultado<InfoBackup> {
  const texto = fotografia(kv);
  const id = `b${agora.toString(36)}`;
  const partes = Math.max(1, Math.ceil(texto.length / PARTE));
  try {
    for (let i = 0; i < partes; i++) kv.set(`bk:${id}:${i}`, texto.slice(i * PARTE, (i + 1) * PARTE));
  } catch (e) {
    for (let i = 0; i < partes; i++) kv.delete(`bk:${id}:${i}`);
    return falha(`Não coube no mundo: ${e}`);
  }
  const info: InfoBackup = { id, t: agora, partes, tamanho: texto.length, soma: soma(texto), rotulo };
  const idx = lerLista(kv, INDICE, infoValida);
  idx.push(info);
  while (idx.length > MAX_BACKUPS) {
    const velho = idx.shift();
    if (velho) for (let i = 0; i < velho.partes; i++) kv.delete(`bk:${velho.id}:${i}`);
  }
  return salvarLista(kv, INDICE, idx, MAX_BACKUPS) ? certo(info) : falha("Não consegui gravar o índice.");
}

function juntar(kv: KV, info: InfoBackup): string | undefined {
  let texto = "";
  for (let i = 0; i < info.partes; i++) {
    const p = kv.get(`bk:${info.id}:${i}`);
    if (p === undefined) return undefined;
    texto += p;
  }
  return texto.length === info.tamanho && soma(texto) === info.soma ? texto : undefined;
}

/** A cópia está íntegra? (todas as partes presentes e a soma confere) */
export const validar = (kv: KV, id: string): boolean => {
  const info = listar(kv).find((b) => b.id === id);
  return !!info && juntar(kv, info) !== undefined;
};

/** Restaura uma cópia: valida, faz uma cópia automática do estado atual, apaga o que não estava na cópia e regrava o resto. */
export function restaurar(kv: KV, id: string, agora: number): Resultado<{ chaves: number }> {
  const info = listar(kv).find((b) => b.id === id);
  if (!info) return falha("Essa cópia não existe mais.");
  const texto = juntar(kv, info);
  if (texto === undefined) return falha("A cópia está danificada (a verificação não confere). Nada foi mudado.");
  const dados: Record<string, string> = {};
  try {
    const obj = JSON.parse(texto) as { v?: number; dados?: Record<string, unknown> };
    if (obj.v !== 1 || typeof obj.dados !== "object" || obj.dados === null) return falha("Formato de cópia desconhecido. Nada foi mudado.");
    for (const [k, v] of Object.entries(obj.dados)) {
      if (!k.startsWith(PREFIXO_DADOS) || typeof v !== "string") return falha("A cópia tem itens inválidos. Nada foi mudado.");
      dados[k] = v;
    }
  } catch {
    return falha("A cópia não pôde ser lida. Nada foi mudado.");
  }
  const antes = criar(kv, agora, "Antes de restaurar");
  if (!antes.ok) return falha(`Não consegui fazer a cópia de segurança antes de restaurar: ${antes.motivo}`);
  for (const k of kv.chaves(PREFIXO_DADOS)) if (!(k in dados)) kv.delete(k);
  for (const [k, v] of Object.entries(dados)) kv.set(k, v);
  return certo({ chaves: Object.keys(dados).length });
}
