/** Ligações com o jogo: entrada/saída de jogadores, tempo jogado, comando, item e anúncio de módulos. */
import { CommandPermissionLevel, CustomCommandStatus, Player, ScriptEventSource, system, world, type CustomCommandOrigin, type CustomCommandResult } from "@minecraft/server";
import { EVENTO_ANUNCIO, EVENTO_PERGUNTA } from "../../../../packages/contracts/src/index.ts";
import { registrarEntrada, registrarMorte, somarTempo } from "../nucleo/jogadores.ts";
import { atualizarRecorde, registrar as registrarSessao } from "../nucleo/sessoes.ts";
import { MANIFESTO, agora, kv, modulos, nivelDe, pode } from "./contexto.ts";
import { abrirPrincipal } from "./menu_principal.ts";
import { denunciar } from "./menu_denuncias.ts";
import { aplicarRank, publicarTabela } from "./ranks_jogo.ts";
import { aplicarBanimentoSeHouver } from "./punicoes.ts";

export const ITEM_PAINEL = "bedhost:painel";
const SALVAR_TEMPO_TICKS = 20 * 60;

/** Quando cada jogador começou a contar tempo (ms). */
const desde = new Map<string, number>();
/** Nome de cada jogador online (o evento de saída só traz o ID). */
const nomes = new Map<string, string>();

function fecharTempo(id: string): void {
  const inicio = desde.get(id);
  if (inicio === undefined) return;
  somarTempo(kv, id, (agora() - inicio) / 1000);
  desde.set(id, agora());
}

function tentarAbrir(p: Player): void {
  if (!pode(p, "painel.abrir")) {
    p.sendMessage("§c[BedPanel] O painel é só para a equipe do servidor.");
    return;
  }
  system.run(() => void abrirPrincipal(p).catch((e) => console.warn(`[BedPanel] erro no menu: ${e}`)));
}

function anunciar(): void {
  system.sendScriptEvent(EVENTO_ANUNCIO, JSON.stringify(MANIFESTO));
}

/** Comando e outros registros que só podem acontecer na inicialização do jogo. */
export function registrarNaInicializacao(): void {
  system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
    customCommandRegistry.registerCommand(
      { name: "bedhost:painel", description: "Abre o painel de administração do BedHost (só para a equipe)", permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false },
      (origem: CustomCommandOrigin): CustomCommandResult => {
        const quem = origem.sourceEntity;
        if (!(quem instanceof Player)) return { status: CustomCommandStatus.Failure, message: "Só jogadores podem abrir o painel." };
        if (!pode(quem, "painel.abrir")) return { status: CustomCommandStatus.Failure, message: "O painel é só para a equipe do servidor." };
        tentarAbrir(quem);
        return { status: CustomCommandStatus.Success };
      },
    );
    customCommandRegistry.registerCommand(
      { name: "bedhost:denunciar", description: "Denuncia um jogador para a equipe do servidor", permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false },
      (origem: CustomCommandOrigin): CustomCommandResult => {
        const quem = origem.sourceEntity;
        if (!(quem instanceof Player)) return { status: CustomCommandStatus.Failure, message: "Só jogadores podem denunciar." };
        system.run(() => void denunciar(quem).catch((e) => console.warn(`[BedPanel] erro na denúncia: ${e}`)));
        return { status: CustomCommandStatus.Success };
      },
    );
  });
}

/** Tudo o que precisa do mundo já carregado. */
export function iniciar(): void {
  world.afterEvents.worldLoad.subscribe(() => {
    for (const p of world.getAllPlayers()) {
      registrarEntrada(kv, p.id, p.name, agora(), nivelDe(p));
      desde.set(p.id, agora());
      nomes.set(p.id, p.name);
      aplicarRank(p);
    }
    atualizarRecorde(kv, world.getAllPlayers().length, agora());
    anunciar();
    publicarTabela();
  });

  world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
    if (!initialSpawn) return;
    try {
      registrarEntrada(kv, player.id, player.name, agora(), nivelDe(player));
      desde.set(player.id, agora());
      nomes.set(player.id, player.name);
      registrarSessao(kv, { t: agora(), id: player.id, nome: player.name, tipo: "entrou" });
      atualizarRecorde(kv, world.getAllPlayers().length, agora());
      aplicarRank(player);
      aplicarBanimentoSeHouver(player);
    } catch (e) {
      console.warn(`[BedPanel] entrada de ${player.name}: ${e}`);
    }
  });

  world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    fecharTempo(playerId);
    desde.delete(playerId);
    registrarSessao(kv, { t: agora(), id: playerId, nome: nomes.get(playerId) ?? "?", tipo: "saiu" });
    nomes.delete(playerId);
  });

  world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
    if (deadEntity instanceof Player) registrarMorte(kv, deadEntity.id);
  });

  // grava o tempo jogado a cada minuto: um travamento do servidor perde no máximo 1 minuto
  system.runInterval(() => {
    for (const p of world.getAllPlayers()) {
      if (!desde.has(p.id)) desde.set(p.id, agora());
      fecharTempo(p.id);
    }
  }, SALVAR_TEMPO_TICKS);

  world.afterEvents.itemUse.subscribe(({ source, itemStack }) => {
    if (itemStack.typeId === ITEM_PAINEL) tentarAbrir(source);
  });

  // descoberta de módulos: só aceita mensagens enviadas por outros scripts (system.sendScriptEvent), nunca um jogador digitando /scriptevent
  system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.sourceType !== ScriptEventSource.Server) return;
    if (ev.id === EVENTO_ANUNCIO) {
      if (!modulos.registrar(ev.message)) console.warn("[BedPanel] anúncio de módulo inválido ignorado.");
    } else if (ev.id === EVENTO_PERGUNTA) {
      anunciar();
      publicarTabela();
    }
  });
}
