/** Estado e utilidades compartilhadas pela camada do jogo. */
import { PlayerPermissionLevel, world, type Player } from "@minecraft/server";
import { RegistroDeModulos, type ManifestoModulo } from "../../../../packages/contracts/src/index.ts";
import { registrar as registrarAuditoria } from "../nucleo/auditoria.ts";
import { lerConfig, type Config } from "../nucleo/config.ts";
import { COR_NIVEL, NOMES_NIVEL, nivelEfetivo, permitido, type Acao, type Nivel } from "../nucleo/niveis.ts";
import { obter as obterFicha } from "../nucleo/jogadores.ts";
import { grupoDe, grupoLibera, nivelComGrupo } from "../nucleo/grupos.ts";
import { KVMundo } from "./kv_mundo.ts";

export const VERSAO_PAINEL = "2.0.0";
export const API_ALVO = "@minecraft/server 2.10.0 · @minecraft/server-ui 2.2.0";
export const TITULO = "§l§9Bed§bPanel§r";

export const kv = new KVMundo();
export const modulos = new RegistroDeModulos();

/** Manifesto que o BedPanel anuncia aos outros módulos BedHost. */
export const MANIFESTO: ManifestoModulo = {
  id: "bedpanel",
  nome: "BedPanel",
  versao: VERSAO_PAINEL,
  contrato: 1,
  capacidades: ["panel.administration", "panel.moderation", "panel.warps", "ranks.identity", "economy.zap", "community.clans", "shop.store", "kits.manage"],
  integracoesOpcionais: ["chat.templates"],
};

export const config = (): Config => lerConfig(kv);

/** Cargo do jogador: o maior entre a tag de cargo, OP (se configurado) e o cargo base do grupo de permissão dele. */
export function nivelDe(p: Player): Nivel {
  const base = nivelEfetivo(p.getTags(), p.playerPermissionLevel === PlayerPermissionLevel.Operator, config().opsSaoDonos);
  return nivelComGrupo(base, grupoDe(kv, p.id));
}

/** Pode fazer a ação? Pelo cargo ou por uma ação extra liberada no grupo de permissão (nunca as ações fixas: o grupo não as recebe). */
export function pode(p: Player, acao: Acao): boolean {
  return permitido(nivelDe(p), acao, config().permissoes) || grupoLibera(grupoDe(kv, p.id), acao);
}

/** Cargo de um jogador pelo ID: usa o jogador online (ao vivo) ou o último cargo visto na ficha. */
export function nivelPorId(id: string): Nivel {
  const online = jogadorOnline(id);
  if (online) return nivelDe(online);
  return obterFicha(kv, id)?.nivel ?? 0;
}

export function jogadorOnline(id: string): Player | undefined {
  return world.getAllPlayers().find((p) => p.id === id);
}

export function rotuloNivel(n: Nivel): string {
  return `${COR_NIVEL[n]}${NOMES_NIVEL[n]}§r`;
}

export const agora = (): number => Date.now();

/** Registra no log da equipe e, se configurado, avisa os membros da equipe que estão online. */
export function auditar(ator: Player, acao: string, alvo?: string, detalhe?: string, avisar = false): void {
  try {
    registrarAuditoria(kv, { t: agora(), ator: ator.name, aid: ator.id, acao, alvo, det: detalhe }, config().maxAuditoria);
  } catch (e) {
    console.warn(`[BedPanel] auditoria falhou: ${e}`);
  }
  if (!avisar || !config().avisarEquipe) return;
  const linha = `§9[BedPanel]§r §7${ator.name} §f${acao}${alvo ? ` §7→ §f${alvo}` : ""}${detalhe ? ` §8(${detalhe})` : ""}`;
  for (const p of world.getAllPlayers()) {
    if (p.id !== ator.id && pode(p, "painel.abrir")) p.sendMessage(linha);
  }
}

/** Confere a permissão NO MOMENTO da ação (o menu pode ter ficado aberto enquanto o cargo mudou). */
export function exigir(p: Player, acao: Acao): boolean {
  if (pode(p, acao)) return true;
  p.sendMessage("§c[BedPanel] Você não tem permissão para isso.");
  return false;
}
