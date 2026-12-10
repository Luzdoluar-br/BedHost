import type { Player } from "@minecraft/server";
import * as bans from "../nucleo/banimentos.ts";
import { formatarData, formatarRestante } from "../nucleo/texto.ts";
import { agora, exigir, kv, pode } from "./contexto.ts";
import { silenciar, temModulo } from "./menu_integracoes.ts";
import { menuJogadores, perfil } from "./menu_jogadores.ts";
import { abrirPrincipal } from "./menu_principal.ts";
import { desbanir } from "./punicoes.ts";
import { menu, type Botao } from "./ui.ts";

export async function menuModeracao(p: Player): Promise<void> {
  const ativos = bans.listarAtivos(kv, agora()).length;
  const botoes: Botao[] = [];
  if (pode(p, "jogadores.ver")) botoes.push({ texto: "Punir um jogador\n§8procure pelo nome", icone: "buscar", ao: () => menuJogadores(p) });
  if (pode(p, "mod.silenciar") && temModulo("chat.templates")) botoes.push({ texto: "Silenciar no chat", icone: "expulsar", ao: () => silenciar(p, () => menuModeracao(p)) });
  botoes.push({ texto: `Banidos §8(${ativos})`, icone: "banir", ao: () => listaBanidos(p) });
  await menu(p, "Moderação", "§7Você só age sobre quem tem cargo menor que o seu.", botoes, () => abrirPrincipal(p), "hub", "moderacao");
}

async function listaBanidos(p: Player): Promise<void> {
  const lista = bans.listarAtivos(kv, agora());
  await menu(
    p,
    "Banidos",
    lista.length ? `§7${lista.length} banimento(s) ativo(s)` : "§7Ninguém banido no momento.",
    lista.slice(0, 40).map((b) => ({
      texto: `§c${b.nome}§r\n§8${formatarRestante(b.ate, agora())}`,
      ao: () => detalheBan(p, b.id),
    })),
    () => menuModeracao(p),
  );
}

async function detalheBan(p: Player, id: string): Promise<void> {
  const b = bans.consultar(kv, id, agora());
  if (!b) return listaBanidos(p);
  const corpo = [`§7Jogador: §f${b.nome}`, `§7Motivo: §f${b.motivo}`, `§7Por: §f${b.por}`, `§7Em: §f${formatarData(b.quando)}`, `§7Fim: §f${b.ate === 0 ? "permanente" : formatarData(b.ate)}`].join("\n");
  const botoes: Botao[] = [{ texto: "Ver perfil", icone: "jogadores", ao: () => perfil(p, id, () => detalheBan(p, id)) }];
  if (pode(p, "mod.desbanir")) {
    botoes.push({
      texto: "§aDesbanir",
      icone: "desbanir",
      ao: async () => {
        if (!exigir(p, "mod.desbanir")) return;
        await desbanir(p, { id, nome: b.nome });
        await listaBanidos(p);
      },
    });
  }
  await menu(p, b.nome, corpo, botoes, () => listaBanidos(p));
}

