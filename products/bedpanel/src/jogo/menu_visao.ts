import { system, world, type Player } from "@minecraft/server";
import * as aud from "../nucleo/auditoria.ts";
import * as bans from "../nucleo/banimentos.ts";
import { contarAbertas } from "../nucleo/denuncias.ts";
import { todas } from "../nucleo/jogadores.ts";
import { recentes, recorde } from "../nucleo/sessoes.ts";
import { formatarData, formatarDuracao } from "../nucleo/texto.ts";
import { API_ALVO, VERSAO_PAINEL, agora, kv, pode } from "./contexto.ts";
import { menuDenuncias } from "./menu_denuncias.ts";
import { abrirPrincipal } from "./menu_principal.ts";
import { mensagem, menu, type Botao } from "./ui.ts";

/** Primeira página do painel: estado geral, alertas e atividade recente. */
export async function visaoGeral(p: Player): Promise<void> {
  const rec = recorde(kv);
  const abertas = pode(p, "denuncias.ver") ? contarAbertas(kv) : 0;
  const banidos = bans.listarAtivos(kv, agora()).length;
  const alertas: string[] = [];
  if (abertas) alertas.push(`§e${abertas} denúncia(s) aguardando análise`);
  if (!alertas.length) alertas.push("§aTudo em ordem.");
  const linhas = [
    `§7Online agora: §f${world.getAllPlayers().length} §8· §7Registrados: §f${todas(kv).length}`,
    `§7Recorde: §f${rec.pico || "—"}${rec.em ? ` §8(${formatarData(rec.em)})` : ""}`,
    `§7Mundo ativo há: §f${formatarDuracao(Math.floor(system.currentTick / 20))}`,
    `§7BedPanel §f${VERSAO_PAINEL} §8· ${API_ALVO}`,
    `§7Banidos agora: §f${banidos}`,
    "",
    "§bCentral de atenção",
    ...alertas,
  ];
  if (pode(p, "admin.auditoria")) {
    const ult = aud.listar(kv, 0, 3).itens;
    if (ult.length) linhas.push("", "§bAtividade recente", ...ult.map((e) => `§8${formatarData(e.t)} §7${e.ator} §f${e.acao}${e.alvo ? ` §7→ ${e.alvo}` : ""}`));
  }
  const botoes: Botao[] = [];
  if (pode(p, "denuncias.ver")) botoes.push({ texto: `Denúncias${abertas ? ` §e(${abertas})` : ""}`, icone: "aviso", ao: () => menuDenuncias(p, () => visaoGeral(p)) });
  botoes.push({ texto: "Entradas e saídas", icone: "historico", ao: () => sessoes(p) });
  await menu(p, "Visão geral", linhas.join("\n"), botoes, () => abrirPrincipal(p));
}

async function sessoes(p: Player): Promise<void> {
  const l = recentes(kv, 20);
  const corpo = l.length ? l.map((e) => `§8${formatarData(e.t)} ${e.tipo === "entrou" ? "§a+" : "§c-"} §f${e.nome}`).join("\n") : "§7Ninguém entrou ou saiu ainda.";
  await mensagem(p, "Entradas e saídas", corpo, () => visaoGeral(p));
}
