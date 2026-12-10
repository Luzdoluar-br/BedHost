/** Menus por categoria do painel da equipe (Comunidade, Sistemas, Personalização). Cada um só mostra o que o cargo permite. */
import type { Player } from "@minecraft/server";
import { pode } from "./contexto.ts";
import { pedirConfigChat } from "./menu_chat.ts";
import { menuClasAdmin } from "./menu_cla.ts";
import { menuSugestoes, menuTickets } from "./menu_atendimento.ts";
import { menuEconomiaAdmin } from "./menu_economia.ts";
import { menuEventos, menuMissoes, menuVotacoes } from "./menu_eventos.ts";
import { temModulo } from "./menu_integracoes.ts";
import { menuDiarioAdmin, menuKitsJogador } from "./menu_kits.ts";
import { menuLojaAdmin } from "./menu_loja.ts";
import { abrirPrincipal } from "./menu_principal.ts";
import { menuRanks } from "./menu_ranks.ts";
import { menuAutomaticas } from "./menu_sistemas.ts";
import { menuTeste } from "./menu_teste.ts";
import { menu, type Botao } from "./ui.ts";

export async function menuComunidade(p: Player): Promise<void> {
  const aqui = (): Promise<void> => menuComunidade(p);
  const botoes: Botao[] = [
    { texto: "Eventos", icone: "teleporte", ao: () => menuEventos(p, aqui) },
    { texto: "Missões", icone: "aviso", ao: () => menuMissoes(p, aqui) },
    { texto: "Votações", icone: "historico", ao: () => menuVotacoes(p, aqui) },
  ];
  if (pode(p, "tickets.atender")) botoes.push({ texto: "Tickets de suporte", icone: "ajuda", ao: () => menuTickets(p, aqui) });
  botoes.push({ texto: "Sugestões", icone: "mais", ao: () => menuSugestoes(p, aqui) });
  if (pode(p, "clas.gerenciar")) botoes.push({ texto: "Clãs (equipe)", icone: "equipe", ao: () => menuClasAdmin(p, aqui) });
  await menu(p, "Comunidade", "§7Eventos, missões, votações e atendimento aos jogadores.", botoes, () => abrirPrincipal(p), "hub", "comunidade");
}

export async function menuSistemas(p: Player): Promise<void> {
  const aqui = (): Promise<void> => menuSistemas(p);
  const botoes: Botao[] = [];
  if (pode(p, "economia.gerenciar")) botoes.push({ texto: "Economia (Zaps)", icone: "mais", ao: () => menuEconomiaAdmin(p, aqui) });
  if (pode(p, "kits.gerenciar")) botoes.push({ texto: "Kits", icone: "equipe", ao: () => menuKitsJogador(p, aqui, true) });
  if (pode(p, "diario.gerenciar")) botoes.push({ texto: "Recompensa diária", icone: "hora", ao: () => menuDiarioAdmin(p, aqui) });
  if (pode(p, "loja.gerenciar")) botoes.push({ texto: "Loja", icone: "mundo", ao: () => menuLojaAdmin(p, aqui) });
  await menu(p, "Sistemas", "§7Economia, kits, recompensas e loja do servidor.", botoes, () => abrirPrincipal(p), "hub", "sistemas");
}

export async function menuPersonalizacao(p: Player): Promise<void> {
  const aqui = (): Promise<void> => menuPersonalizacao(p);
  const botoes: Botao[] = [];
  if (pode(p, "ranks.gerenciar")) botoes.push({ texto: "Ranks e etiquetas", icone: "equipe", ao: () => menuRanks(p) });
  if (pode(p, "ranks.gerenciar")) botoes.push({ texto: "Jogador de teste", icone: "jogadores", ao: () => menuTeste(p, aqui) });
  if (pode(p, "automaticas.gerenciar")) botoes.push({ texto: "Mensagens automáticas", icone: "historico", ao: () => menuAutomaticas(p, aqui) });
  if (temModulo("chat.templates") && pode(p, "integracoes.ver")) botoes.push({ texto: "Chat (BedChat)", icone: "config", ao: () => pedirConfigChat(p) });
  await menu(p, "Personalização", "§7Ranks, etiquetas, mensagens e o jeito do chat.", botoes, () => abrirPrincipal(p), "hub", "personalizacao");
}
