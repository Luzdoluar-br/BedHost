import { PlayerPermissionLevel, world, type Player } from "@minecraft/server";
import * as bans from "../nucleo/banimentos.ts";
import * as hist from "../nucleo/historico.ts";
import { ROTULO_PUNICAO } from "../nucleo/historico.ts";
import * as jog from "../nucleo/jogadores.ts";
import { COR_NIVEL, NOMES_NIVEL, TAG_NIVEL, podeAgirSobre, podeAtribuir, type Nivel } from "../nucleo/niveis.ts";
import { etiqueta } from "../nucleo/ranks.ts";
import { formatarData, formatarDuracao, formatarRestante, sanitizar } from "../nucleo/texto.ts";
import { agora, auditar, exigir, jogadorOnline, kv, nivelDe, nivelPorId, pode, rotuloNivel } from "./contexto.ts";
import { abrirPrincipal } from "./menu_principal.ts";
import { escolherRank } from "./menu_ranks.ts";
import { rankEfetivoPorId } from "./ranks_jogo.ts";
import { advertir, banir, desbanir, expulsar } from "./punicoes.ts";
import { confirmar, erro, mensagem, menu, modal, novoModal, ok, type Botao } from "./ui.ts";

const POR_PAGINA = 12;

export async function menuJogadores(p: Player): Promise<void> {
  if (!exigir(p, "jogadores.ver")) return;
  const online = world.getAllPlayers().length;
  await menu(
    p,
    "Jogadores",
    "§7Veja quem está no mundo, busque pelo nome ou consulte a equipe.",
    [
      { texto: `Online agora §8(${online})`, icone: "jogadores", ao: () => listaOnline(p) },
      { texto: "Buscar por nome", icone: "buscar", ao: () => buscar(p) },
      { texto: "Equipe", icone: "equipe", ao: () => listaEquipe(p) },
    ],
    () => abrirPrincipal(p),
    "hub",
    "jogadores",
  );
}

async function listaOnline(p: Player, pagina = 0): Promise<void> {
  const todos = world.getAllPlayers().sort((a, b) => a.name.localeCompare(b.name));
  const paginas = Math.max(1, Math.ceil(todos.length / POR_PAGINA));
  const pg = Math.min(pagina, paginas - 1);
  const botoes: Botao[] = todos.slice(pg * POR_PAGINA, (pg + 1) * POR_PAGINA).map((j) => ({
    texto: `${COR_NIVEL[nivelDe(j)]}${j.name}§r\n§8${NOMES_NIVEL[nivelDe(j)]}`,
    ao: () => perfil(p, j.id, () => listaOnline(p, pg)),
  }));
  if (pg > 0) botoes.push({ texto: "§7« Página anterior", ao: () => listaOnline(p, pg - 1) });
  if (pg < paginas - 1) botoes.push({ texto: "§7Próxima página »", ao: () => listaOnline(p, pg + 1) });
  await menu(p, "Online agora", `§7${todos.length} jogador(es) · página ${pg + 1}/${paginas}`, botoes, () => menuJogadores(p));
}

async function buscar(p: Player): Promise<void> {
  const v = await modal(p, novoModal("Buscar jogador").textField("Parte do nome", "Ex.: agat"));
  if (!v) return menuJogadores(p);
  const termo = sanitizar(v[0], 32);
  const achadas = jog.buscar(kv, termo, 25);
  if (achadas.length === 0) {
    erro(p, `Ninguém com "${termo}" no nome. O painel só conhece quem já entrou depois que ele foi instalado.`);
    return menuJogadores(p);
  }
  await menu(
    p,
    "Resultados",
    `§7${achadas.length} encontrado(s) para "${termo}"`,
    achadas.map((f) => ({
      texto: `${COR_NIVEL[f.nivel]}${f.nome}§r\n§8${jogadorOnline(f.id) ? "online" : `visto ${formatarData(f.ultima)}`}`,
      ao: () => perfil(p, f.id, () => buscar(p)),
    })),
    () => menuJogadores(p),
  );
}

async function listaEquipe(p: Player): Promise<void> {
  const equipe = jog.equipe(kv);
  await menu(
    p,
    "Equipe",
    equipe.length ? `§7${equipe.length} membro(s) conhecido(s)` : "§7Ninguém com cargo ainda. Dê um cargo no perfil de um jogador online, ou use /tag NOME add bedhost:moderador.",
    equipe.map((f) => ({
      texto: `${COR_NIVEL[f.nivel]}${f.nome}§r\n§8${NOMES_NIVEL[f.nivel]} · ${jogadorOnline(f.id) ? "online" : "offline"}`,
      ao: () => perfil(p, f.id, () => listaEquipe(p)),
    })),
    () => menuJogadores(p),
  );
}

/** Perfil de um jogador (online ou não) com as ações permitidas ao ator. */
export async function perfil(p: Player, id: string, voltar: () => void | Promise<void>): Promise<void> {
  if (!exigir(p, "jogadores.ver")) return;
  const ficha = jog.obter(kv, id);
  const vivo = jogadorOnline(id);
  const nome = vivo?.name ?? ficha?.nome;
  if (!nome) {
    erro(p, "Não conheço esse jogador.");
    return voltar();
  }
  const alvo = { id, nome };
  const nivelAlvo = nivelPorId(id);
  const ban = bans.consultar(kv, id, agora());
  const linhas = [
    `§7ID: §f${id}`,
    `§7Cargo: ${rotuloNivel(nivelAlvo)}`,
    `§7Rank: ${etiqueta(rankEfetivoPorId(id), true)} §f${rankEfetivoPorId(id).nome}`,
    `§7Estado: ${vivo ? "§aonline" : "§8offline"}`,
    ficha ? `§7Primeira entrada: §f${formatarData(ficha.primeira)}` : "",
    ficha ? `§7Última entrada: §f${formatarData(ficha.ultima)}` : "",
    ficha ? `§7Tempo jogado: §f${formatarDuracao(ficha.tempo)} §8(desde a instalação do painel)` : "",
    ficha ? `§7Mortes: §f${ficha.mortes} §7· Entradas: §f${ficha.entradas}` : "",
    `§7Advertências: §f${hist.contar(kv, id, "advertencia")} §7· Expulsões: §f${hist.contar(kv, id, "expulsao")}`,
    ban ? `§cBANIDO §7(${formatarRestante(ban.ate, agora())}) §8— ${ban.motivo}` : "",
  ];
  if (vivo) {
    const l = vivo.location;
    linhas.push(`§7Posição: §f${Math.floor(l.x)}, ${Math.floor(l.y)}, ${Math.floor(l.z)} §8(${vivo.dimension.id.replace("minecraft:", "")})`);
  }
  const meu = nivelDe(p);
  const alcance = id !== p.id && podeAgirSobre(meu, nivelAlvo);
  const botoes: Botao[] = [];
  if (alcance && pode(p, "mod.advertir")) botoes.push({ texto: "Advertir", icone: "aviso", ao: async () => {
      await advertir(p, alvo);
      await perfil(p, id, voltar);
    } });
  if (alcance && vivo && pode(p, "mod.expulsar")) botoes.push({ texto: "Expulsar", icone: "expulsar", ao: async () => {
      await expulsar(p, alvo);
      await perfil(p, id, voltar);
    } });
  if (alcance && !ban && pode(p, "mod.banir")) botoes.push({ texto: "§cBanir", icone: "banir", ao: async () => {
      await banir(p, alvo);
      await perfil(p, id, voltar);
    } });
  if (ban && pode(p, "mod.desbanir")) botoes.push({ texto: "§aDesbanir", icone: "desbanir", ao: async () => {
      await desbanir(p, alvo);
      await perfil(p, id, voltar);
    } });
  if (alcance && vivo && pode(p, "jogadores.teleportar")) {
    botoes.push({ texto: "Ir até o jogador", icone: "teleporte", ao: () => irAte(p, id, voltar) });
    botoes.push({ texto: "Trazer para mim", icone: "teleporte", ao: () => trazer(p, id, voltar) });
  }
  if (vivo && pode(p, "admin.cargos") && id !== p.id && meu > nivelAlvo) botoes.push({ texto: "Alterar cargo", icone: "equipe", ao: () => alterarCargo(p, id, voltar) });
  if (pode(p, "ranks.atribuir")) botoes.push({ texto: "Alterar rank", icone: "equipe", ao: () => escolherRank(p, id, nome, () => perfil(p, id, voltar)) });
  botoes.push({ texto: "Histórico de punições", icone: "historico", ao: () => historico(p, alvo, () => perfil(p, id, voltar)) });
  await menu(p, nome, linhas.filter(Boolean).join("\n"), botoes, voltar);
}

async function historico(p: Player, alvo: { id: string; nome: string }, voltar: () => void | Promise<void>): Promise<void> {
  const lista = hist.listar(kv, alvo.id);
  const corpo = lista.length
    ? lista
        .slice(0, 15)
        .map((r) => `§8${formatarData(r.t)} §e${ROTULO_PUNICAO[r.tipo]} §7por ${r.por}\n§f  ${r.motivo}${r.ate !== undefined ? ` §8(${r.ate === 0 ? "permanente" : `até ${formatarData(r.ate)}`})` : ""}`)
        .join("\n") + (lista.length > 15 ? `\n§8... e mais ${lista.length - 15} antigas` : "")
    : "§7Nenhuma punição registrada.";
  await mensagem(p, `Histórico de ${alvo.nome}`, corpo, voltar);
}

async function irAte(p: Player, id: string, voltar: () => void | Promise<void>): Promise<void> {
  if (!exigir(p, "jogadores.teleportar")) return;
  const alvo = jogadorOnline(id);
  if (!alvo) {
    erro(p, "O jogador saiu.");
    return voltar();
  }
  if (!podeAgirSobre(nivelDe(p), nivelDe(alvo))) return erro(p, "Você só pode agir sobre quem tem um cargo menor que o seu.");
  p.teleport(alvo.location, { dimension: alvo.dimension });
  auditar(p, "jogadores.teleportar", alvo.name, "foi até o jogador");
  ok(p, `Teleportado até ${alvo.name}.`);
}

async function trazer(p: Player, id: string, voltar: () => void | Promise<void>): Promise<void> {
  if (!exigir(p, "jogadores.teleportar")) return;
  const alvo = jogadorOnline(id);
  if (!alvo) {
    erro(p, "O jogador saiu.");
    return voltar();
  }
  if (!podeAgirSobre(nivelDe(p), nivelDe(alvo))) return erro(p, "Você só pode agir sobre quem tem um cargo menor que o seu.");
  if (!(await confirmar(p, "Trazer jogador", `Trazer §f${alvo.name}§r até você?`))) return;
  const de = jogadorOnline(id);
  if (!de) return erro(p, "O jogador saiu.");
  de.teleport(p.location, { dimension: p.dimension });
  auditar(p, "jogadores.teleportar", de.name, "trouxe o jogador");
  ok(p, `${de.name} foi trazido até você.`);
  de.sendMessage(`§9[BedPanel]§f A equipe (${p.name}) teleportou você até ela.`);
}

/** Remove todos os cargos da equipe do jogador (as tags bedhost:*) e coloca o novo. */
function aplicarCargoNasTags(alvo: Player, novo: Nivel): void {
  for (const t of Object.values(TAG_NIVEL)) if (alvo.hasTag(t)) alvo.removeTag(t);
  if (novo > 0) alvo.addTag(TAG_NIVEL[novo as Exclude<Nivel, 0>]);
}

async function alterarCargo(p: Player, id: string, voltar: () => void | Promise<void>): Promise<void> {
  if (!exigir(p, "admin.cargos")) return;
  const alvo = jogadorOnline(id);
  if (!alvo) {
    erro(p, "O jogador precisa estar online para mudar o cargo.");
    return voltar();
  }
  const meu = nivelDe(p);
  const atual = nivelDe(alvo);
  const opcoes = ([0, 1, 2, 3, 4] as const).filter((n) => n < meu);
  const v = await modal(
    p,
    novoModal(`Cargo de ${alvo.name}`).dropdown("Novo cargo", opcoes.map((n) => NOMES_NIVEL[n]), { defaultValueIndex: Math.min(atual, opcoes.length - 1) }),
  );
  if (!v) return;
  const novo = opcoes[Number(v[0])];
  if (novo === undefined) return;
  // confere de novo: o cargo de quem pede ou do alvo pode ter mudado enquanto o formulário estava aberto
  const alvoAgora = jogadorOnline(id);
  if (!alvoAgora || !exigir(p, "admin.cargos")) return;
  const atualAgora = nivelDe(alvoAgora);
  if (!podeAtribuir(nivelDe(p), atualAgora, novo)) return erro(p, "Você não pode conceder esse cargo (só cargos menores que o seu) nem mudar quem tem cargo igual ou maior.");
  if (alvoAgora.playerPermissionLevel === PlayerPermissionLevel.Operator && novo < atualAgora) return erro(p, "Esse jogador é operador do mundo; o painel não rebaixa operadores.");
  aplicarCargoNasTags(alvoAgora, novo);
  jog.atualizarNivel(kv, id, novo);
  auditar(p, "admin.cargos", alvoAgora.name, `${NOMES_NIVEL[atualAgora]} -> ${NOMES_NIVEL[novo]}`, true);
  ok(p, `${alvoAgora.name} agora é ${NOMES_NIVEL[novo]}.`);
  alvoAgora.sendMessage(`§9[BedPanel]§f Seu cargo na equipe agora é §b${NOMES_NIVEL[novo]}§f.`);
  await perfil(p, id, voltar);
}

