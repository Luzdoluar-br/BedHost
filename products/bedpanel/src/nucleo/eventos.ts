import type { KV } from "./armazenamento.ts";
import { certo, falha, inteiro, lerLista, salvarLista, type Resultado } from "./comum.ts";
import { idValido } from "./banimentos.ts";
import { sanitizar } from "./texto.ts";

export const TIPOS_EVENTO = ["pvp", "parkour", "cacada", "corrida", "construcao", "sobrevivencia", "torneio"] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];
export const ROTULO_TIPO: Record<TipoEvento, string> = { pvp: "PvP", parkour: "Parkour", cacada: "Caça ao tesouro", corrida: "Corrida", construcao: "Construção", sobrevivencia: "Sobrevivência", torneio: "Torneio" };
export type EstadoEvento = "agendado" | "ativo" | "encerrado" | "cancelado";

export interface Evento {
  n: number;
  nome: string;
  tipo: TipoEvento;
  descricao: string;
  inicio: number;
  duracaoMin: number;
  /** Prêmio em Zaps do 1º, 2º e 3º lugar. */
  premios: number[];
  maxParticipantes: number;
  estado: EstadoEvento;
  participantes: { id: string; nome: string }[];
  vencedores: { id: string; nome: string; lugar: number; premio: number }[];
  /** Já avisou "faltam 10 min" (agendado) ou "acabou o tempo" (ativo). */
  avisou: boolean;
}

const CHAVE = "bp:ev";
const CHAVE_PROX = "bp:evn";
const valido = (x: unknown): x is Evento => typeof x === "object" && x !== null && typeof (x as Evento).n === "number" && Array.isArray((x as Evento).participantes);

export const listar = (kv: KV): Evento[] => lerLista(kv, CHAVE, valido);
export const obter = (kv: KV, n: number): Evento | undefined => listar(kv).find((e) => e.n === n);
const emAberto = (e: Evento): boolean => e.estado === "agendado" || e.estado === "ativo";
const salvar = (kv: KV, l: Evento[]): boolean => {
  // guarda tudo o que está agendado/ativo e só os 20 mais recentes já encerrados
  const fechados = l.filter((e) => !emAberto(e)).slice(-20);
  return salvarLista(kv, CHAVE, [...fechados, ...l.filter(emAberto)].sort((a, b) => a.n - b.n), 60);
};

export interface DadosEvento {
  nome: string;
  tipo: TipoEvento;
  descricao: string;
  inicio: number;
  duracaoMin: number;
  premios: number[];
  maxParticipantes: number;
}

export function criar(kv: KV, d: DadosEvento, agora: number): Resultado<Evento> {
  const nome = sanitizar(d.nome, 28);
  if (nome.length < 3) return falha("O nome precisa ter pelo menos 3 letras.");
  if (!TIPOS_EVENTO.includes(d.tipo)) return falha("Tipo de evento inválido.");
  if (!Number.isFinite(d.inicio) || d.inicio < agora - 60000) return falha("O início precisa ser no futuro.");
  const l = listar(kv);
  if (l.filter(emAberto).length >= 20) return falha("Já há 20 eventos agendados ou ativos.");
  const n = inteiro(Number(kv.get(CHAVE_PROX) ?? 1), 1, 1_000_000, 1);
  kv.set(CHAVE_PROX, String(n + 1));
  const e: Evento = {
    n,
    nome,
    tipo: d.tipo,
    descricao: sanitizar(d.descricao, 120),
    inicio: Math.floor(d.inicio),
    duracaoMin: inteiro(d.duracaoMin, 1, 1440, 30),
    premios: [0, 1, 2].map((i) => inteiro(d.premios[i], 0, 1_000_000, 0)),
    maxParticipantes: inteiro(d.maxParticipantes, 0, 500, 0),
    estado: "agendado",
    participantes: [],
    vencedores: [],
    avisou: false,
  };
  l.push(e);
  return salvar(kv, l) ? certo(e) : falha("Não consegui gravar.");
}

export function inscrever(kv: KV, n: number, jogador: { id: string; nome: string }): Resultado {
  if (!idValido(jogador.id)) return falha("Jogador inválido.");
  const l = listar(kv);
  const e = l.find((x) => x.n === n);
  if (!e || !emAberto(e)) return falha("Esse evento não aceita inscrições.");
  if (e.participantes.some((p) => p.id === jogador.id)) return falha("Você já está inscrito.");
  if (e.maxParticipantes > 0 && e.participantes.length >= e.maxParticipantes) return falha("O evento está lotado.");
  e.participantes.push({ id: jogador.id, nome: sanitizar(jogador.nome, 32) });
  return salvar(kv, l) ? certo(undefined) : falha("Não consegui gravar.");
}

export function desinscrever(kv: KV, n: number, jogador: string): Resultado {
  const l = listar(kv);
  const e = l.find((x) => x.n === n);
  if (!e) return falha("Esse evento não existe mais.");
  if (!e.participantes.some((p) => p.id === jogador)) return falha("Você não estava inscrito.");
  e.participantes = e.participantes.filter((p) => p.id !== jogador);
  return salvar(kv, l) ? certo(undefined) : falha("Não consegui gravar.");
}

export function cancelar(kv: KV, n: number): Resultado {
  const l = listar(kv);
  const e = l.find((x) => x.n === n);
  if (!e || !emAberto(e)) return falha("Esse evento já terminou.");
  e.estado = "cancelado";
  return salvar(kv, l) ? certo(undefined) : falha("Não consegui gravar.");
}

/** Encerra o evento com os vencedores (ids de participantes, do 1º ao 3º). Devolve quem ganha quanto, para a camada do jogo pagar. */
export function concluir(kv: KV, n: number, vencedores: string[]): Resultado<Evento["vencedores"]> {
  const l = listar(kv);
  const e = l.find((x) => x.n === n);
  if (!e || !emAberto(e)) return falha("Esse evento já terminou.");
  if (new Set(vencedores).size !== vencedores.length || vencedores.length > 3) return falha("Escolha até 3 vencedores diferentes.");
  const lista: Evento["vencedores"] = [];
  for (const [i, id] of vencedores.entries()) {
    const p = e.participantes.find((x) => x.id === id);
    if (!p) return falha("Só quem se inscreveu pode ganhar.");
    lista.push({ id: p.id, nome: p.nome, lugar: i + 1, premio: e.premios[i] ?? 0 });
  }
  e.estado = "encerrado";
  e.vencedores = lista;
  return salvar(kv, l) ? certo(lista) : falha("Não consegui gravar.");
}

export interface Transicao {
  evento: Evento;
  tipo: "aviso10" | "inicio" | "tempoEsgotado";
}

/**
 * Chamada de tempos em tempos: devolve o que mudou (aviso de 10 min, início, fim do tempo) para o jogo anunciar.
 * Não encerra sozinho: quem decide os vencedores é a equipe.
 */
export function avancar(kv: KV, agora: number): Transicao[] {
  const l = listar(kv);
  const saida: Transicao[] = [];
  for (const e of l) {
    if (e.estado === "agendado") {
      if (agora >= e.inicio) {
        e.estado = "ativo";
        e.avisou = false;
        saida.push({ evento: e, tipo: "inicio" });
      } else if (!e.avisou && e.inicio - agora <= 10 * 60000) {
        e.avisou = true;
        saida.push({ evento: e, tipo: "aviso10" });
      }
    } else if (e.estado === "ativo" && !e.avisou && agora >= e.inicio + e.duracaoMin * 60000) {
      e.avisou = true;
      saida.push({ evento: e, tipo: "tempoEsgotado" });
    }
  }
  if (saida.length) salvar(kv, l);
  return saida;
}
