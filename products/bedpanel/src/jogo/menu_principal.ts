import { world, type Player } from "@minecraft/server";
import { LISTA_ACOES } from "../nucleo/niveis.ts";
import { exigir, nivelDe, pode, rotuloNivel } from "./contexto.ts";
import { visaoGeral } from "./menu_visao.ts";
import { menuAdmin } from "./menu_admin.ts";
import { menuComunidade, menuPersonalizacao, menuSistemas } from "./menu_categorias.ts";
import { menuAjuda } from "./menu_guia.ts";
import { menuIntegracoes } from "./menu_integracoes.ts";
import { menuJogadores } from "./menu_jogadores.ts";
import { menuModeracao } from "./menu_moderacao.ts";
import { menuMundo } from "./menu_mundo.ts";
import { menu, type Botao } from "./ui.ts";

const temAlguma = (p: Player, ...prefixos: string[]): boolean => LISTA_ACOES.some((a) => prefixos.some((x) => a.startsWith(x)) && pode(p, a));

/** Porta de entrada do painel: 10 categorias. Só aparece o que o cargo de quem abriu permite. */
export async function abrirPrincipal(p: Player): Promise<void> {
  if (!exigir(p, "painel.abrir")) return;
  const aqui = (): Promise<void> => abrirPrincipal(p);
  const botoes: Botao[] = [{ texto: "Visão geral", icone: "diagnostico", ao: () => visaoGeral(p) }];
  if (pode(p, "jogadores.ver")) botoes.push({ texto: "Jogadores", icone: "jogadores", ao: () => menuJogadores(p) });
  if (temAlguma(p, "mod.")) botoes.push({ texto: "Moderação", icone: "moderacao", ao: () => menuModeracao(p) });
  if (temAlguma(p, "eventos.", "missoes.", "votacoes.", "tickets.", "sugestoes.", "clas.")) botoes.push({ texto: "Comunidade", icone: "equipe", ao: () => menuComunidade(p) });
  if (temAlguma(p, "economia.", "kits.", "diario.", "loja.")) botoes.push({ texto: "Sistemas", icone: "mais", ao: () => menuSistemas(p) });
  if (temAlguma(p, "ranks.gerenciar", "automaticas.")) botoes.push({ texto: "Personalização", icone: "config", ao: () => menuPersonalizacao(p) });
  if (temAlguma(p, "mundo.", "protecao.", "otimizador.")) botoes.push({ texto: "Mundo", icone: "mundo", ao: () => menuMundo(p) });
  if (pode(p, "integracoes.ver")) botoes.push({ texto: "Integrações", icone: "modulos", ao: () => menuIntegracoes(p, aqui) });
  botoes.push({ texto: "Administração", icone: "admin", ao: () => menuAdmin(p) });
  botoes.push({ texto: "Ajuda", icone: "ajuda", ao: () => menuAjuda(p, aqui) });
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
