/** Caminho completo de uma mensagem de chat, sem tocar no jogo: silêncio, canal, anti-spam, filtro, menções e formato. */
import type { AntiSpam } from "./antispam.ts";
import { analisarCanal, comMarca, type Canal } from "./canais.ts";
import type { ConfigChat } from "./config.ts";
import { censurar } from "./filtro.ts";
import { destacarMencoes, encontrarMencoes, escolherFormato, limparMensagem, renderizar, type ClaInfo, type RankInfo } from "./formato.ts";
import { silencioDe, type MapaSilencio } from "./silencio.ts";

export interface Remetente {
  id: string;
  nome: string;
  rank?: RankInfo;
  cla?: ClaInfo;
  /** Faz parte da equipe (Ajudante ou mais): isento de anti-spam e modo lento, e pode usar o canal de anúncios. */
  staff: boolean;
  mundo: string;
  /** Tem o rank mínimo do canal VIP. Se não vier, vale como "tem" (quem monta a entrada decide). */
  vip?: boolean;
}

export interface Entrada {
  remetente: Remetente;
  mensagem: string;
  agora: number;
  /** "HH:MM" no fuso do servidor. */
  hora: string;
  /** Nomes de todos os jogadores online (para achar menções). */
  nomesOnline: readonly string[];
}

export type Saida =
  | { acao: "bloquear"; aviso: string }
  | { acao: "enviar"; canal: Canal; linha: string; texto: string; mencionados: string[]; discord: boolean };

const bloquear = (aviso: string): Saida => ({ acao: "bloquear", aviso: `§c${aviso}` });

export function processar(e: Entrada, cfg: ConfigChat, anti: AntiSpam, silencios: MapaSilencio): Saida {
  const r = e.remetente;
  const s = silencioDe(silencios, r.id, e.agora);
  if (s) return bloquear(`Você está silenciado por mais ${Math.max(1, Math.ceil((s.ate - e.agora) / 60000))} min.`);

  const { canal, texto: bruto, ligado } = analisarCanal(limparMensagem(e.mensagem), cfg);
  if (!ligado) return bloquear("Esse canal está desligado neste servidor.");
  if (canal === "anuncios" && !r.staff) return bloquear("Só a equipe pode usar o canal de anúncios.");
  if (canal === "staff" && !r.staff) return bloquear("Só a equipe pode usar o canal da equipe.");
  if (canal === "vip" && !r.staff && r.vip === false) return bloquear("O canal VIP é só para quem tem VIP.");
  if (canal === "cla" && !r.cla) return bloquear("Você não está em um clã.");
  if (bruto === "") return bloquear("Escreva a mensagem depois do prefixo do canal.");

  const v = anti.verificar(r.id, bruto, e.agora, cfg, r.staff);
  if (!v.ok) return bloquear(v.motivo);
  let texto = v.texto;

  if (cfg.filtro.ativo && !r.staff) {
    const f = censurar(texto, cfg.filtro.palavras);
    if (f.achadas > 0) {
      if (cfg.filtro.acao === "bloquear") return bloquear("Sua mensagem tem palavras que não são permitidas aqui.");
      texto = f.texto;
    }
  }

  const plano = texto; // sem destaque: é o que vai ao Discord e ao histórico
  const mencionados = cfg.mencoes ? encontrarMencoes(texto, e.nomesOnline) : [];
  if (mencionados.length) texto = destacarMencoes(texto, mencionados);

  const dados = { jogador: r.nome, rank: r.rank, cla: r.cla, mundo: r.mundo, hora: e.hora, mensagem: texto };
  const linha = canal === "anuncios" ? `§d[Anúncio]§r ${texto}` : comMarca(canal, renderizar(escolherFormato(cfg, r.nome, r.rank?.id), dados));
  return { acao: "enviar", canal, linha, texto: plano, mencionados, discord: canal === "global" && cfg.discord };
}

/** Linha de mensagem privada, igual para quem envia e quem recebe (só muda a ponta). */
export const linhaPrivada = (de: string, para: string, texto: string): string => `§8[§dPrivado§8]§r §f${de} §8→ §f${para}§8:§r ${texto}`;
