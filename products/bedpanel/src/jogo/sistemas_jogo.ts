/**
 * Ligações dos sistemas novos com o jogo: missões (matar, minerar, jogar), proteção, agendador (eventos, votações,
 * mensagens automáticas, entregas, validade de ranks), clãs publicados em tags, boas-vindas e eventos para o Discord.
 */
import { BlockTypes, Player, ScriptEventSource, system, world, type Entity } from "@minecraft/server";
import { EVENTO_CHAT_CONFIG_ATUAL, EVENTO_CHAT_HISTORICO_RES, EVENTO_CHAT_STATUS, EVENTO_CLAS_TABELA, EVENTO_ENTREGA, EVENTO_ENTREGA_OK, EVENTO_PONTE_EVENTO, EVENTO_PONTE_STATUS, ReceptorGrande, TAG_CLA, enviarGrande } from "../../../../packages/contracts/src/index.ts";
import * as aut from "../nucleo/automaticas.ts";
import * as cla from "../nucleo/cla.ts";
import { Limitador } from "../nucleo/comum.ts";
import * as dia from "../nucleo/diario.ts";
import * as ev from "../nucleo/eventos.ts";
import * as loja from "../nucleo/loja.ts";
import * as mis from "../nucleo/missoes.ts";
import * as prot from "../nucleo/protecao.ts";
import * as vo from "../nucleo/votacoes.ts";
import * as zap from "../nucleo/zap.ts";
import { agora, kv, pode } from "./contexto.ts";
import { abrirConfigChat, mostrarHistoricoChat } from "./menu_chat.ts";
import { menuPersonalizacao } from "./menu_categorias.ts";
import { estado } from "./menu_integracoes.ts";
import { anunciarResultado } from "./menu_eventos.ts";
import { processarEntregas } from "./menu_loja.ts";
import { aplicarProtecao } from "./menu_sistemas.ts";
import { aplicarRank } from "./ranks_jogo.ts";

const TICKS_AGENDADOR = 20 * 20;
const TICKS_MINUTO = 20 * 60;

// ------------------------------------------------------------------ missões
function pagarMissoes(p: Player, feitas: mis.Missao[]): void {
  for (const m of feitas) {
    if (m.premio > 0) zap.creditar(kv, p.id, m.premio, agora(), `Missão: ${m.nome}`, "recompensa");
    p.sendMessage(`§a[Missões] Concluída: §f${m.nome}§a! +§e${zap.formatarZap(m.premio)}`);
  }
}

function registrarProgresso(p: Player, obj: mis.TipoObjetivo, alvo: string, qtd: number): void {
  try {
    pagarMissoes(p, mis.registrar(kv, p.id, obj, alvo, qtd, agora()));
  } catch (e) {
    console.warn(`[BedPanel] missão de ${p.name}: ${e}`);
  }
}

// ------------------------------------------------------------------ proteção
const avisoProtecao = new Limitador(1, 3000);

function nasZonaProtegida(x: number, z: number, dimensaoId: string): boolean {
  const c = prot.lerProtecao(kv);
  if (!c.spawnAtivo || dimensaoId !== "minecraft:overworld") return false;
  const s = world.getDefaultSpawnLocation();
  return prot.dentroDaProtecao(x, z, s.x, s.z, c.raio);
}

function bloqueiaPorProtecao(p: Player, x: number, z: number, dimensaoId: string): boolean {
  if (!nasZonaProtegida(x, z, dimensaoId) || pode(p, "protecao.ignorar")) return false;
  if (avisoProtecao.usar(p.id, agora()) === 0) system.run(() => p.sendMessage("§c[Proteção] Esta área do spawn é protegida."));
  return true;
}

/** Itens que mudam o mundo ao clicar em um bloco: blocos, baldes e isqueiro. */
const itemMudaOMundo = (typeId: string): boolean => BlockTypes.get(typeId) !== undefined || typeId.endsWith("_bucket") || typeId === "minecraft:flint_and_steel";

// ------------------------------------------------------------------ clãs em tags
let ultimaTabelaClas = "";

function sincronizarClas(): void {
  const tabela = JSON.stringify(cla.tabelaPublica(kv));
  for (const p of world.getAllPlayers()) {
    const meu = cla.claDe(kv, p.id);
    for (const t of p.getTags()) if (t.startsWith(TAG_CLA) && t !== TAG_CLA + meu?.id) p.removeTag(t);
    if (meu && !p.hasTag(TAG_CLA + meu.id)) p.addTag(TAG_CLA + meu.id);
  }
  if (tabela !== ultimaTabelaClas) {
    ultimaTabelaClas = tabela;
    enviarGrande((i, m) => system.sendScriptEvent(i, m), (fn, k) => void system.runTimeout(fn, k), EVENTO_CLAS_TABELA, tabela);
  }
}

// ------------------------------------------------------------------ Discord
const paraDiscord = (tipo: string, texto: string): void => system.sendScriptEvent(EVENTO_PONTE_EVENTO, JSON.stringify({ tipo, texto }));

// ------------------------------------------------------------------ agendador
const ultimoEnvio = new Map<string, number>();

function agendador(): void {
  try {
    for (const t of ev.avancar(kv, agora())) {
      const nome = t.evento.nome;
      const msg = t.tipo === "aviso10" ? `§d[Eventos] §fO evento §e${nome}§f começa em 10 minutos! Inscreva-se em /bedhost:menu` : t.tipo === "inicio" ? `§d[Eventos] §aO evento §e${nome}§a começou!` : `§d[Eventos] §eO tempo de §f${nome}§e acabou. A equipe vai anunciar os vencedores.`;
      world.sendMessage(msg);
      paraDiscord("evento", msg.replace(/§./g, ""));
      if (t.tipo === "tempoEsgotado") for (const j of world.getAllPlayers()) if (pode(j, "eventos.gerenciar")) j.sendMessage(`§d[Eventos] §fEncerre §e${nome}§f e escolha os vencedores em Comunidade > Eventos.`);
    }
    for (const v of vo.fecharVencidas(kv, agora())) anunciarResultado(v);

    const lista = aut.listar(kv);
    for (const m of lista) if (!ultimoEnvio.has(m.id)) ultimoEnvio.set(m.id, agora());
    for (const id of aut.vencidas(lista, ultimoEnvio, agora())) {
      const m = lista.find((x) => x.id === id);
      if (!m) continue;
      ultimoEnvio.set(id, agora());
      world.sendMessage(`§b[Aviso] §f${m.texto}`);
    }

    processarEntregas();
    for (const p of world.getAllPlayers()) aplicarRank(p);
    sincronizarClas();
  } catch (e) {
    console.warn(`[BedPanel] agendador: ${e}`);
  }
}

// ------------------------------------------------------------------ entrada de jogador
function aoEntrar(p: Player, primeiraVez: boolean): void {
  try {
    if (primeiraVez) {
      const inicial = zap.lerConfigZap(kv).saldoInicial;
      if (inicial > 0) zap.creditar(kv, p.id, inicial, agora(), "Saldo inicial", "recompensa");
    }
    const bv = aut.lerBoasVindas(kv);
    if (bv.ativa) p.sendMessage(`§b${aut.aplicarBoasVindas(bv.texto, p.name)}`);
    const d = dia.lerConfigDiario(kv);
    if (d.ativo && !dia.situacao(kv, p.id, agora()).jaPegou) p.sendMessage("§e[Recompensa] Você tem a recompensa diária para resgatar! /bedhost:menu");
    const convites = cla.convitesPendentes(kv, p.id, agora()).length;
    if (convites) p.sendMessage(`§6[Clãs] Você tem ${convites} convite(s) de clã.`);
    processarEntregas();
    paraDiscord("entrou", `${p.name} entrou no servidor.`);
  } catch (e) {
    console.warn(`[BedPanel] boas-vindas de ${p.name}: ${e}`);
  }
}

/** Chamado pela ligação principal quando um jogador entra pela primeira vez na sessão. */
export function aoJogadorEntrar(p: Player, primeiraVezNoMundo: boolean): void {
  system.runTimeout(() => aoEntrar(p, primeiraVezNoMundo), 60);
}

export function aoJogadorSair(nome: string): void {
  paraDiscord("saiu", `${nome} saiu do servidor.`);
}

// ------------------------------------------------------------------ ligações
export function iniciarSistemas(): void {
  world.afterEvents.worldLoad.subscribe(() => {
    zap.recuperarPendencia(kv);
    aplicarProtecao();
    sincronizarClas();
  });

  world.afterEvents.entityDie.subscribe(({ deadEntity, damageSource }) => {
    const matador: Entity | undefined = damageSource.damagingEntity;
    if (matador instanceof Player && matador.id !== deadEntity.id) registrarProgresso(matador, "matar", deadEntity.typeId, 1);
    if (deadEntity instanceof Player) paraDiscord("morte", `${deadEntity.name} morreu.`);
  });

  world.afterEvents.playerBreakBlock.subscribe(({ player, brokenBlockPermutation }) => registrarProgresso(player, "minerar", brokenBlockPermutation.type.id, 1));

  // proteção do spawn
  world.beforeEvents.playerBreakBlock.subscribe((e) => {
    if (bloqueiaPorProtecao(e.player, e.block.location.x, e.block.location.z, e.block.dimension.id)) e.cancel = true;
  });
  world.beforeEvents.playerInteractWithBlock.subscribe((e) => {
    if (!e.itemStack || !itemMudaOMundo(e.itemStack.typeId)) return;
    const l = e.block.location;
    if (bloqueiaPorProtecao(e.player, l.x, l.z, e.block.dimension.id)) e.cancel = true;
  });
  world.beforeEvents.explosion.subscribe((e) => {
    if (prot.lerProtecao(kv).semExplosoes) e.setImpactedBlocks([]);
  });

  // minutos jogados e agendador
  system.runInterval(() => {
    for (const p of world.getAllPlayers()) registrarProgresso(p, "jogar", "qualquer", 1);
  }, TICKS_MINUTO);
  system.runInterval(agendador, TICKS_AGENDADOR);
  system.runInterval(sincronizarClas, 20 * 5); // o clã novo aparece no chat em até 5 s

  // mensagens de outros módulos
  const receptor = new ReceptorGrande();
  system.afterEvents.scriptEventReceive.subscribe((bruto) => {
    if (bruto.sourceType !== ScriptEventSource.Server) return;
    const e = receptor.normalizar(bruto.id, bruto.message, Date.now());
    if (!e) return;
    try {
      if (e.id === EVENTO_PONTE_STATUS) {
        const d = JSON.parse(e.message) as { ok?: boolean; latenciaMs?: number; erro?: string; discord?: boolean; ultimaTroca?: number; rede?: boolean };
        estado.ponte = { ok: d.ok === true, latenciaMs: Number(d.latenciaMs) || 0, erro: String(d.erro ?? "").slice(0, 120), discord: d.discord === true, ultimaTroca: Number(d.ultimaTroca) || 0, rede: d.rede === true, recebidoEm: agora() };
      } else if (e.id === EVENTO_CHAT_STATUS) {
        const d = JSON.parse(e.message) as { ativo?: boolean; silenciados?: number };
        estado.chat = { ativo: d.ativo === true, silenciados: Number(d.silenciados) || 0, recebidoEm: agora() };
      } else if (e.id === EVENTO_CHAT_CONFIG_ATUAL) {
        const d = JSON.parse(e.message) as { para?: unknown; config?: unknown };
        const id = String(d.para ?? "");
        void abrirConfigChat(id, d.config, () => {
          const pl = world.getAllPlayers().find((j) => j.id === id);
          return pl ? menuPersonalizacao(pl) : undefined;
        });
      } else if (e.id === EVENTO_CHAT_HISTORICO_RES) {
        const d = JSON.parse(e.message) as { para?: unknown; itens?: { t: number; jogador: string; canal: string; texto: string }[] };
        void mostrarHistoricoChat(String(d.para ?? ""), Array.isArray(d.itens) ? d.itens : []);
      } else if (e.id === EVENTO_ENTREGA) {
        const d = JSON.parse(e.message) as { id?: unknown; jogador?: unknown; produto?: unknown };
        const r = loja.enfileirarEntrega(kv, { id: String(d.id ?? ""), jogador: String(d.jogador ?? ""), produto: String(d.produto ?? "") });
        const idEntrega = String(d.id ?? "");
        if (!r.ok) {
          console.warn(`[BedPanel] entrega externa recusada: ${r.motivo}`);
          for (const j of world.getAllPlayers()) if (pode(j, "loja.gerenciar")) j.sendMessage(`§c[Loja] Uma compra externa foi recusada (${r.motivo}). Confira os SKUs do BedBridge.`);
        } else processarEntregas();
        // avisa a ponte que a entrega está guardada (ou foi recusada de vez): só então ela confirma ao serviço
        if (/^[A-Za-z0-9_-]{1,64}$/.test(idEntrega)) system.sendScriptEvent(EVENTO_ENTREGA_OK, JSON.stringify({ id: idEntrega, ok: r.ok }));
      }
    } catch (err) {
      console.warn(`[BedPanel] mensagem de módulo inválida (${e.id}): ${err}`);
    }
  });
}
