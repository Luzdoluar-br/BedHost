import { world, type Player } from "@minecraft/server";
import { LISTA_ACOES } from "../nucleo/niveis.ts";
import { exigir, nivelDe, pode, rotuloNivel } from "./contexto.ts";
import { visaoGeral } from "./menu_visao.ts";
import { menuAdmin } from "./menu_admin.ts";
import { menuJogadores } from "./menu_jogadores.ts";
import { menuModeracao } from "./menu_moderacao.ts";
import { menuRanks } from "./menu_ranks.ts";
import { menuMundo } from "./menu_mundo.ts";
import { menu, type Botao } from "./ui.ts";

const temAlguma = (p: Player, prefixo: string): boolean => LISTA_ACOES.some((a) => a.startsWith(prefixo) && pode(p, a));

/** Porta de entrada do painel. Só aparece o que o cargo de quem abriu permite. */
export async function abrirPrincipal(p: Player): Promise<void> {
  if (!exigir(p, "painel.abrir")) return;
  const botoes: Botao[] = [{ texto: "Visão geral", icone: "diagnostico", ao: () => visaoGeral(p) }];
  if (pode(p, "jogadores.ver")) botoes.push({ texto: "Jogadores", icone: "jogadores", ao: () => menuJogadores(p) });
  if (temAlguma(p, "mod.")) botoes.push({ texto: "Moderação", icone: "moderacao", ao: () => menuModeracao(p) });
  if (temAlguma(p, "mundo.")) botoes.push({ texto: "Mundo", icone: "mundo", ao: () => menuMundo(p) });
  if (pode(p, "ranks.gerenciar")) botoes.push({ texto: "Ranks", icone: "equipe", ao: () => menuRanks(p) });
  botoes.push({ texto: "Administração", icone: "admin", ao: () => menuAdmin(p) });
  await menu(
    p,
    "Painel",
    `§7Olá, §f${p.name} §8· ${rotuloNivel(nivelDe(p))} §8· §f${world.getAllPlayers().length} §7online`,
    botoes,
    undefined,
    "hub",
    "painel",
  );
}
