/**
 * BedChat: chat com rank, clã, canais, mensagens privadas, menções, filtro, anti-spam e silêncio.
 * Usa o evento de chat da API Beta: sem os recursos Beta ligados no mundo o módulo avisa no log e não faz nada
 * (o chat continua o do jogo). Fala com o BedPanel (stable) só por script events (ver packages/contracts).
 */
import { CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, Player, PlayerPermissionLevel, ScriptEventSource, system, world, type CustomCommandOrigin, type CustomCommandResult } from "@minecraft/server";
import {
  EVENTO_ANUNCIO,
  EVENTO_CHAT_CONFIG,
  EVENTO_CHAT_CONFIG_ATUAL,
  EVENTO_CHAT_CONFIG_NOVA,
  EVENTO_CHAT_HISTORICO,
  EVENTO_CHAT_HISTORICO_RES,
  EVENTO_CHAT_MSG,
  EVENTO_CHAT_MUTAR,
  EVENTO_CHAT_STATUS,
  EVENTO_CLAS_TABELA,
  EVENTO_DISCORD_MSG,
  EVENTO_PERGUNTA,
  EVENTO_RANKS_TABELA,
  ReceptorGrande,
  TAG_CLA,
  TAG_RANK,
  enviarGrande,
  type ManifestoModulo,
} from "../../../packages/contracts/src/index.ts";
import { gravar, ler } from "../../bedpanel/src/nucleo/armazenamento.ts";
import { TAG_NIVEL } from "../../bedpanel/src/nucleo/niveis.ts";
import { sanitizar } from "../../bedpanel/src/nucleo/texto.ts";
import { KVMundo } from "../../bedpanel/src/jogo/kv_mundo.ts";
import { AntiSpam } from "./nucleo/antispam.ts";
import { PREFIXOS, type Canal } from "./nucleo/canais.ts";
import { linhaPrivada, processar, type Remetente } from "./nucleo/chat.ts";
import { configPadrao, sanearConfig, type ConfigChat } from "./nucleo/config.ts";
import { nomeDoMundo, type ClaInfo, type RankInfo } from "./nucleo/formato.ts";
import { acrescentar, limparVencidos, sanearMapa, silenciar, silencioDe, type EntradaHistorico, type MapaSilencio } from "./nucleo/silencio.ts";
import { sinalDoChat } from "./jogo/beta.ts";

export const VERSAO_CHAT = "2.0.0";
const MANIFESTO: ManifestoModulo = {
  id: "bedchat",
  nome: "BedChat",
  versao: VERSAO_CHAT,
  contrato: 1,
  capacidades: ["chat.templates", "chat.channels", "chat.mute"],
  integracoesOpcionais: ["ranks.identity", "community.clans", "bridge.discord"],
};

const kv = new KVMundo();
const C_CFG = "bc:cfg";
const C_MUDO = "bc:mudo";
const C_HIST = "bc:hist";

// Os dados ficam em propriedades dinâmicas do mundo, que NÃO podem ser lidas na carga do script (execução inicial): por isso começam
// no padrão e são lidos em carregarDados(), quando o mundo termina de carregar.
let config: ConfigChat = configPadrao();
let silencios: MapaSilencio = {};
let historico: EntradaHistorico[] = [];
let historicoSujo = false;

function carregarDados(): void {
  try {
    config = sanearConfig(ler(kv, C_CFG, 1, configPadrao));
    silencios = sanearMapa(ler(kv, C_MUDO, 1, () => ({})));
    historico = ler<EntradaHistorico[]>(kv, C_HIST, 1, () => []).filter((e) => typeof e?.t === "number" && typeof e.texto === "string").slice(-100);
  } catch (e) {
    console.warn(`[BedChat] não consegui ler os dados salvos (usando o padrão): ${e}`);
  }
}
const anti = new AntiSpam();

// tabelas publicadas pelo BedPanel
let ranks: { ranks: RankInfo[]; padrao: string } = { ranks: [], padrao: "jogador" };
let clas: Record<string, ClaInfo> = {};

/** Último jogador que mandou mensagem privada a cada jogador (para /bedchat:r). */
const ultimoPrivado = new Map<string, string>();

const agora = (): number => Date.now();
const ehStaff = (p: Player): boolean => p.playerPermissionLevel === PlayerPermissionLevel.Operator || (Object.values(TAG_NIVEL) as string[]).some((t) => p.hasTag(t));

function rankDo(p: Player): RankInfo | undefined {
  const tag = p.getTags().find((t) => t.startsWith(TAG_RANK));
  const id = tag ? tag.slice(TAG_RANK.length) : ranks.padrao;
  return ranks.ranks.find((r) => r.id === id) ?? ranks.ranks.find((r) => r.id === ranks.padrao);
}

/** O jogador tem o rank VIP (ou um acima dele na lista)? Se o servidor não tem rank "vip", só a equipe usa o canal. */
function temVip(p: Player): boolean {
  const ordem = ranks.ranks.map((r) => r.id);
  const minimo = ordem.indexOf("vip");
  const meu = ordem.indexOf(rankDo(p)?.id ?? "");
  return minimo >= 0 && meu >= 0 && meu <= minimo;
}

function claDo(p: Player): ClaInfo | undefined {
  const tag = p.getTags().find((t) => t.startsWith(TAG_CLA));
  return tag ? clas[tag.slice(TAG_CLA.length)] : undefined;
}

function hora(): string {
  const d = new Date(agora() - 3 * 3600_000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

function salvarConfig(): void {
  if (!gravar(kv, C_CFG, 1, config)) console.warn("[BedChat] configuração grande demais, não gravada.");
}
function salvarMudos(): void {
  silencios = limparVencidos(silencios, agora());
  gravar(kv, C_MUDO, 1, silencios);
}

const anunciar = (): void => system.sendScriptEvent(EVENTO_ANUNCIO, JSON.stringify(MANIFESTO));
const publicarEstado = (): void => system.sendScriptEvent(EVENTO_CHAT_STATUS, JSON.stringify({ ativo: config.ativo, silenciados: Object.keys(limparVencidos(silencios, agora())).length }));

// ------------------------------------------------------------------ entrega por canal
const enviar = (p: Player, linha: string): void => {
  try {
    if (p.isValid) p.sendMessage(linha);
  } catch (e) {
    console.warn(`[BedChat] envio para ${p.name}: ${e}`);
  }
};

/** Quem pode ler a linha de cada canal. `null` = o canal global (o jogo entrega, ver aoFalar). */
function destinatarios(canal: Canal, de: Player, todos: Player[]): Player[] | null {
  switch (canal) {
    case "global":
      return null;
    case "anuncios":
    case "ajuda":
      return todos;
    case "staff":
      return todos.filter((p) => p.id === de.id || ehStaff(p));
    case "cla": {
      const tag = de.getTags().find((t) => t.startsWith(TAG_CLA));
      return tag ? todos.filter((p) => p.hasTag(tag)) : [de];
    }
    case "vip": {
      return todos.filter((p) => p.id === de.id || ehStaff(p) || temVip(p));
    }
    case "local": {
      const raio = config.canais.raioLocal;
      const o = de.location;
      return todos.filter((p) => {
        if (p.id === de.id || ehStaff(p)) return true;
        if (p.dimension.id !== de.dimension.id) return false;
        const l = p.location;
        return Math.hypot(l.x - o.x, l.y - o.y, l.z - o.z) <= raio;
      });
    }
  }
}

// ------------------------------------------------------------------ o chat
function aoFalar(ev: import("./jogo/beta.ts").ChatSendBeforeEvent): void {
  if (ev.cancel || !config.ativo) return;
  let privado = false;
  try {
    const todos = ev.targets ?? world.getAllPlayers();
    const r: Remetente = { id: ev.sender.id, nome: ev.sender.name, rank: rankDo(ev.sender), cla: claDo(ev.sender), staff: ehStaff(ev.sender), mundo: nomeDoMundo(ev.sender.dimension.id), vip: temVip(ev.sender) };
    const saida = processar({ remetente: r, mensagem: ev.message, agora: agora(), hora: hora(), nomesOnline: world.getAllPlayers().map((p) => p.name) }, config, anti, silencios);
    if (saida.acao === "bloquear") {
      ev.cancel = true;
      ev.sender.sendMessage(saida.aviso);
      return;
    }
    privado = saida.canal !== "global";
    historico = acrescentar(historico, { t: agora(), jogador: r.nome, canal: saida.canal, texto: saida.texto });
    historicoSujo = true;
    const nomesMencionados = new Set(saida.mencionados);
    system.run(() => {
      for (const p of world.getAllPlayers()) if (nomesMencionados.has(p.name) && p.id !== ev.sender.id) p.playSound("random.orb", { volume: 0.6 });
      if (saida.discord) system.sendScriptEvent(EVENTO_CHAT_MSG, JSON.stringify({ jogador: r.nome, rank: r.rank?.nome ?? "", texto: saida.texto, canal: saida.canal }));
    });

    const lista = destinatarios(saida.canal, ev.sender, [...todos]);
    if (lista === null) {
      // canal global: quem já recebeu a linha nova não recebe a do jogo; se algo falhar no meio a do jogo segue só para quem ficou sem
      const faltam: Player[] = [];
      for (const alvo of todos) {
        if (!alvo.isValid) continue;
        try {
          alvo.sendMessage(saida.linha);
        } catch {
          faltam.push(alvo);
        }
      }
      if (faltam.length) ev.targets = faltam;
      else ev.cancel = true;
      return;
    }
    ev.cancel = true; // antes de entregar: se algo falhar no meio, a mensagem não vai para todos
    for (const p of lista) enviar(p, saida.linha);
    if (saida.canal === "local" && lista.length <= 1) enviar(ev.sender, "§7Ninguém por perto leu. Use §f!mensagem§7 para falar com todos.");
  } catch (e) {
    console.warn(`[BedChat] mensagem de chat: ${e}`);
    if (privado) ev.cancel = true;
  }
}

// ------------------------------------------------------------------ mensagens privadas
function mensagemPrivada(de: Player, alvo: Player | undefined, texto: string): CustomCommandResult {
  if (!config.mensagemPrivada) return { status: CustomCommandStatus.Failure, message: "As mensagens privadas estão desligadas." };
  if (!alvo || !alvo.isValid) return { status: CustomCommandStatus.Failure, message: "Jogador não encontrado." };
  if (alvo.id === de.id) return { status: CustomCommandStatus.Failure, message: "Você não pode mandar mensagem para si mesmo." };
  if (silencioDe(silencios, de.id, agora())) return { status: CustomCommandStatus.Failure, message: "Você está silenciado." };
  const t = sanitizar(texto, 256);
  if (!t) return { status: CustomCommandStatus.Failure, message: "Escreva a mensagem." };
  const limite = anti.verificar(`pm:${de.id}`, t, agora(), config, ehStaff(de));
  if (!limite.ok) return { status: CustomCommandStatus.Failure, message: limite.motivo };
  const linha = linhaPrivada(de.name, alvo.name, limite.texto);
  system.run(() => {
    enviar(de, linha);
    enviar(alvo, linha);
    alvo.playSound("random.orb", { volume: 0.6 });
  });
  ultimoPrivado.set(alvo.id, de.id);
  ultimoPrivado.set(de.id, alvo.id);
  return { status: CustomCommandStatus.Success };
}

function registrarComandos(): void {
  system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
    customCommandRegistry.registerCommand(
      { name: "bedchat:msg", description: "Manda uma mensagem privada (use aspas se tiver espaços)", permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false, mandatoryParameters: [{ name: "jogador", type: CustomCommandParamType.PlayerSelector }, { name: "mensagem", type: CustomCommandParamType.String }] },
      (origem: CustomCommandOrigin, alvos: unknown, texto: unknown): CustomCommandResult => {
        const de = origem.sourceEntity;
        if (!(de instanceof Player)) return { status: CustomCommandStatus.Failure, message: "Só jogadores." };
        const alvo = Array.isArray(alvos) ? (alvos[0] as Player | undefined) : undefined;
        return mensagemPrivada(de, alvo, String(texto ?? ""));
      },
    );
    customCommandRegistry.registerCommand(
      { name: "bedchat:r", description: "Responde a última mensagem privada (use aspas se tiver espaços)", permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false, mandatoryParameters: [{ name: "mensagem", type: CustomCommandParamType.String }] },
      (origem: CustomCommandOrigin, texto: unknown): CustomCommandResult => {
        const de = origem.sourceEntity;
        if (!(de instanceof Player)) return { status: CustomCommandStatus.Failure, message: "Só jogadores." };
        const id = ultimoPrivado.get(de.id);
        return id ? mensagemPrivada(de, world.getAllPlayers().find((p) => p.id === id), String(texto ?? "")) : { status: CustomCommandStatus.Failure, message: "Ninguém te mandou mensagem ainda." };
      },
    );
    customCommandRegistry.registerCommand(
      { name: "bedchat:canais", description: "Mostra os canais do chat e como usar", permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false },
      (origem: CustomCommandOrigin): CustomCommandResult => {
        const de = origem.sourceEntity;
        if (de instanceof Player) {
          const linhas = [
            "§9Canais do chat §8(escreva o símbolo antes da mensagem)",
            "§f! §7global (padrão)",
            config.canais.local ? `§f${PREFIXOS.local} §7local (até ${config.canais.raioLocal} blocos)` : "",
            config.canais.cla ? `§f${PREFIXOS.cla} §7seu clã` : "",
            config.canais.vip && (ehStaff(de) || temVip(de)) ? `§f${PREFIXOS.vip} §7VIP` : "",
            config.canais.ajuda ? `§f${PREFIXOS.ajuda} §7ajuda` : "",
            config.canais.staff && ehStaff(de) ? `§f${PREFIXOS.staff} §7equipe` : "",
            config.canais.anuncios && ehStaff(de) ? `§f${PREFIXOS.anuncios} §7anúncio` : "",
            config.mensagemPrivada ? "§f/bedchat:msg jogador \"texto\" §7privado · §f/bedchat:r \"texto\" §7responder" : "",
          ].filter(Boolean);
          system.run(() => de.sendMessage(linhas.join("\n")));
        }
        return { status: CustomCommandStatus.Success };
      },
    );
  });
}

// ------------------------------------------------------------------ mensagens de outros módulos
const receptor = new ReceptorGrande();
function aoReceberEvento(bruto: { id: string; message: string; sourceType: ScriptEventSource }): void {
  if (bruto.sourceType !== ScriptEventSource.Server) return;
  const e = receptor.normalizar(bruto.id, bruto.message, Date.now());
  if (!e) return;
  try {
    switch (e.id) {
      case EVENTO_RANKS_TABELA: {
        const d = JSON.parse(e.message) as { ranks?: unknown; padrao?: unknown };
        if (Array.isArray(d.ranks)) ranks = { ranks: d.ranks.filter((r): r is RankInfo => typeof r?.id === "string" && typeof r.nome === "string" && typeof r.cor === "string").map((r) => ({ ...r, placa: typeof r.placa === "string" ? r.placa : "" })).slice(0, 40), padrao: typeof d.padrao === "string" ? d.padrao : "jogador" };
        break;
      }
      case EVENTO_CLAS_TABELA: {
        const d = JSON.parse(e.message) as Record<string, ClaInfo>;
        clas = Object.fromEntries(Object.entries(d).filter(([, c]) => typeof c?.tag === "string" && typeof c.cor === "string").slice(0, 200));
        break;
      }
      case EVENTO_PERGUNTA:
        anunciar();
        publicarEstado();
        break;
      case EVENTO_DISCORD_MSG: {
        const d = JSON.parse(e.message) as { autor?: unknown; texto?: unknown };
        const autor = sanitizar(d.autor, 32);
        const texto = sanitizar(d.texto, 256);
        if (autor && texto) world.sendMessage(`§9[Discord]§r §f${autor} §8»§r ${texto}`);
        break;
      }
      case EVENTO_CHAT_CONFIG:
        enviarGrande((i, m) => system.sendScriptEvent(i, m), (fn, k) => void system.runTimeout(fn, k), EVENTO_CHAT_CONFIG_ATUAL, JSON.stringify({ para: e.message, config }));
        break;
      case EVENTO_CHAT_CONFIG_NOVA: {
        const d = JSON.parse(e.message) as { por?: unknown; config?: unknown };
        config = sanearConfig(d.config);
        salvarConfig();
        publicarEstado();
        console.warn(`[BedChat] configuração alterada por ${sanitizar(d.por, 32) || "?"}.`);
        break;
      }
      case EVENTO_CHAT_MUTAR: {
        const d = JSON.parse(e.message) as { id?: unknown; nome?: unknown; minutos?: unknown; por?: unknown };
        const minutos = Number(d.minutos);
        silencios = silenciar(silencios, String(d.id ?? ""), sanitizar(d.nome, 32), minutos, sanitizar(d.por, 32), agora());
        salvarMudos();
        const alvo = world.getAllPlayers().find((p) => p.id === String(d.id));
        alvo?.sendMessage(minutos > 0 ? `§cVocê foi silenciado por ${Math.floor(minutos)} min.` : "§aVocê pode voltar a falar no chat.");
        publicarEstado();
        break;
      }
      case EVENTO_CHAT_HISTORICO:
        enviarGrande((i, m) => system.sendScriptEvent(i, m), (fn, k) => void system.runTimeout(fn, k), EVENTO_CHAT_HISTORICO_RES, JSON.stringify({ para: e.message, itens: historico.slice(-40) }));
        break;
    }
  } catch (err) {
    console.warn(`[BedChat] mensagem inválida (${e.id}): ${err}`);
  }
}

// ------------------------------------------------------------------ início
const sinal = sinalDoChat();
if (!sinal) {
  console.warn("[BedChat] O evento de chat não existe: ligue os recursos Beta (APIs Beta) no mundo. O chat segue o do jogo.");
} else {
  sinal.subscribe(aoFalar);
}
registrarComandos();
system.afterEvents.scriptEventReceive.subscribe(aoReceberEvento);
world.afterEvents.worldLoad.subscribe(() => {
  carregarDados();
  anunciar();
  system.sendScriptEvent(EVENTO_PERGUNTA, ""); // pede a tabela de ranks e de clãs ao BedPanel
  publicarEstado();
});
world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  anti.esquecer(playerId);
  anti.esquecer(`pm:${playerId}`);
  ultimoPrivado.delete(playerId);
});
// grava o histórico a cada 30 s (não a cada mensagem) e limpa silêncios vencidos
system.runInterval(() => {
  if (historicoSujo) {
    gravar(kv, C_HIST, 1, historico);
    historicoSujo = false;
  }
  if (Object.values(silencios).some((s) => s.ate <= agora())) salvarMudos();
  publicarEstado();
}, 20 * 30);
