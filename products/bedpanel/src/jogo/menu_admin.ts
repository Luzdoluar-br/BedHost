import { system, world, type Player } from "@minecraft/server";
import * as aud from "../nucleo/auditoria.ts";
import * as bans from "../nucleo/banimentos.ts";
import { LIMITE_AUDITORIA, gravarConfig } from "../nucleo/config.ts";
import * as jog from "../nucleo/jogadores.ts";
import { ACOES, LISTA_ACOES, NOMES_NIVEL, TAG_NIVEL, nivelMinimo, type Nivel } from "../nucleo/niveis.ts";
import { formatarData, formatarDuracao } from "../nucleo/texto.ts";
import * as warps from "../nucleo/warps.ts";
import { API_ALVO, MANIFESTO, VERSAO_PAINEL, agora, auditar, config, exigir, kv, modulos, pode } from "./contexto.ts";
import { abrirPrincipal } from "./menu_principal.ts";
import { reaplicarTodos } from "./ranks_jogo.ts";
import { confirmar, erro, mensagem, menu, modal, novoModal, ok, type Botao } from "./ui.ts";

const POR_PAGINA = 8;

export async function menuAdmin(p: Player): Promise<void> {
  const botoes: Botao[] = [];
  if (pode(p, "admin.config")) botoes.push({ texto: "Configurações", icone: "config", ao: () => menuConfig(p) });
  if (pode(p, "admin.permissoes")) botoes.push({ texto: "Permissões por ação", icone: "chave", ao: () => menuPermissoes(p) });
  if (pode(p, "admin.auditoria")) botoes.push({ texto: "Registro da equipe", icone: "historico", ao: () => menuAuditoria(p, 0) });
  if (pode(p, "admin.diagnostico")) botoes.push({ texto: "Diagnóstico", icone: "diagnostico", ao: () => menuDiagnostico(p) });
  botoes.push({ texto: "Módulos instalados", icone: "modulos", ao: () => menuModulos(p) });
  botoes.push({ texto: "Ajuda e primeiros passos", icone: "ajuda", ao: () => menuAjuda(p) });
  await menu(p, "Administração", `§7BedPanel §f${VERSAO_PAINEL}`, botoes, () => abrirPrincipal(p), "hub", "admin");
}

async function menuConfig(p: Player): Promise<void> {
  if (!exigir(p, "admin.config")) return;
  const c = config();
  const v = await modal(
    p,
    novoModal("Configurações")
      .toggle("Operadores do mundo contam como Dono", { defaultValue: c.opsSaoDonos, tooltip: "Desligue só depois de ter a tag bedhost:dono (/tag SEU_NOME add bedhost:dono), senão você perde o acesso." })
      .toggle("Avisar a equipe online sobre punições e mudanças", { defaultValue: c.avisarEquipe })
      .toggle("Visual azul personalizado", { defaultValue: c.visual, tooltip: "Desligue se o menu aparecer em branco ou se outro addon também mudar os formulários." })
      .toggle("Mostrar o rank sobre a cabeça dos jogadores", { defaultValue: c.nomeComRank })
      .toggle("Usar etiquetas (glyphs) nos ranks", { defaultValue: c.glyphs, tooltip: "As etiquetas precisam do pack BedPanel_RP em quem joga; sem ele aparece um quadradinho." })
      .slider("Ações guardadas no registro da equipe", LIMITE_AUDITORIA.min, LIMITE_AUDITORIA.max, { defaultValue: c.maxAuditoria, valueStep: 10 }),
  );
  if (!v) return menuAdmin(p);
  if (!exigir(p, "admin.config")) return;
  const novo = { ...config(), opsSaoDonos: v[0] === true, avisarEquipe: v[1] === true, visual: v[2] === true, nomeComRank: v[3] === true, glyphs: v[4] === true, maxAuditoria: Number(v[5]) };
  if (!novo.opsSaoDonos && !p.hasTag(TAG_NIVEL[4])) {
    erro(p, `Para desligar isso você precisa da tag ${TAG_NIVEL[4]}. Use: /tag @s add ${TAG_NIVEL[4]}`);
    return menuConfig(p);
  }
  if (!gravarConfig(kv, novo)) return erro(p, "Não consegui gravar as configurações.");
  auditar(p, "admin.config", undefined, `ops=${novo.opsSaoDonos} avisar=${novo.avisarEquipe} visual=${novo.visual} max=${novo.maxAuditoria}`, true);
  reaplicarTodos();
  ok(p, "Configurações salvas.");
  await menuAdmin(p);
}

async function menuPermissoes(p: Player): Promise<void> {
  if (!exigir(p, "admin.permissoes")) return;
  const c = config();
  const editaveis = LISTA_ACOES.filter((a) => !("fixa" in ACOES[a] && ACOES[a].fixa));
  const botoes: Botao[] = editaveis.map((a) => {
    const min = nivelMinimo(a, c.permissoes);
    const alterada = c.permissoes[a] !== undefined;
    return { texto: `${ACOES[a].descricao}\n§8${alterada ? "§e" : ""}a partir de: ${NOMES_NIVEL[min]}`, ao: () => editarPermissao(p, a) };
  });
  botoes.push({
    texto: "§7Restaurar padrões",
    ao: async () => {
      if (!exigir(p, "admin.permissoes")) return;
      if (!(await confirmar(p, "Restaurar padrões", "Voltar todas as permissões ao padrão do BedPanel?"))) return menuPermissoes(p);
      gravarConfig(kv, { ...config(), permissoes: {} });
      auditar(p, "admin.permissoes", undefined, "restaurou os padrões", true);
      ok(p, "Permissões restauradas.");
      await menuPermissoes(p);
    },
  });
  await menu(p, "Permissões", "§7Escolha a partir de qual cargo cada ação é liberada.\n§8Abrir o painel e alterar configurações/permissões são sempre fixos.", botoes, () => menuAdmin(p));
}

async function editarPermissao(p: Player, acao: (typeof LISTA_ACOES)[number]): Promise<void> {
  if (!exigir(p, "admin.permissoes")) return;
  const niveis: Nivel[] = [1, 2, 3, 4];
  const atual = nivelMinimo(acao, config().permissoes);
  const v = await modal(p, novoModal(ACOES[acao].descricao).dropdown("Liberar a partir do cargo", niveis.map((n) => NOMES_NIVEL[n]), { defaultValueIndex: niveis.indexOf(atual) }));
  if (!v) return menuPermissoes(p);
  const novo = niveis[Number(v[0])];
  if (novo === undefined || !exigir(p, "admin.permissoes")) return;
  const c = config();
  const permissoes = { ...c.permissoes };
  if (novo === ACOES[acao].nivel) delete permissoes[acao];
  else permissoes[acao] = novo;
  gravarConfig(kv, { ...c, permissoes });
  auditar(p, "admin.permissoes", acao, `${NOMES_NIVEL[atual]} -> ${NOMES_NIVEL[novo]}`, true);
  ok(p, `${ACOES[acao].descricao}: a partir de ${NOMES_NIVEL[novo]}.`);
  await menuPermissoes(p);
}

async function menuAuditoria(p: Player, pagina: number): Promise<void> {
  if (!exigir(p, "admin.auditoria")) return;
  const r = aud.listar(kv, pagina, POR_PAGINA);
  const pg = Math.min(pagina, r.paginas - 1);
  const corpo = r.itens.length
    ? r.itens.map((e) => `§8${formatarData(e.t)}\n§f${e.ator} §7${e.acao}${e.alvo ? ` §f${e.alvo}` : ""}${e.det ? `\n§8  ${e.det}` : ""}`).join("\n")
    : "§7Nenhuma ação registrada ainda.";
  const botoes: Botao[] = [];
  if (pg > 0) botoes.push({ texto: "§7« Mais novas", ao: () => menuAuditoria(p, pg - 1) });
  if (pg < r.paginas - 1) botoes.push({ texto: "§7Mais antigas »", ao: () => menuAuditoria(p, pg + 1) });
  await menu(p, `Registro (${pg + 1}/${r.paginas})`, `${corpo}\n\n§8${r.total} ação(ões) guardada(s)`, botoes, () => menuAdmin(p));
}

async function menuDiagnostico(p: Player): Promise<void> {
  if (!exigir(p, "admin.diagnostico")) return;
  let bytes = 0;
  const chaves = kv.chaves("bp:");
  for (const k of chaves) bytes += (kv.get(k) ?? "").length;
  const c = config();
  const alteradas = Object.keys(c.permissoes).length;
  const linhas = [
    `§7Versão do BedPanel: §f${VERSAO_PAINEL}`,
    `§7API do Minecraft: §f${API_ALVO}`,
    `§7Tempo desde que o mundo abriu: §f${formatarDuracao(system.currentTick / 20)}`,
    `§7Jogadores online: §f${world.getAllPlayers().length} §7· conhecidos: §f${jog.todas(kv).length}`,
    `§7Banimentos ativos: §f${bans.listarAtivos(kv, agora()).length}`,
    `§7Warps: §f${warps.listar(kv).length}`,
    `§7Ações no registro: §f${aud.total(kv)} §8(máx. ${c.maxAuditoria})`,
    `§7Permissões alteradas: §f${alteradas}`,
    `§7Dados do painel no mundo: §f${chaves.length} itens, ~${(bytes / 1024).toFixed(1)} KB`,
    `§7Módulos BedHost encontrados: §f${modulos.listar().length}`,
    "§8Tudo aqui é medido de verdade (contagens e tamanhos). O painel não mede TPS nem consumo do servidor: a API não oferece.",
  ];
  await mensagem(p, "Diagnóstico", linhas.join("\n"), () => menuAdmin(p));
}

async function menuModulos(p: Player): Promise<void> {
  const outros = modulos.listar().filter((m) => m.id !== MANIFESTO.id);
  const corpo = [
    `§f${MANIFESTO.nome} §7${MANIFESTO.versao} §8(este)\n§8  ${MANIFESTO.capacidades.join(", ")}`,
    ...outros.map((m) => `§f${m.nome} §7${m.versao}\n§8  ${m.capacidades.join(", ") || "sem capacidades"}`),
    outros.length === 0 ? "\n§7Nenhum outro módulo BedHost encontrado. O BedPanel funciona sozinho; quando outros módulos forem instalados, eles aparecem aqui." : "",
  ].filter(Boolean);
  await mensagem(p, "Módulos instalados", corpo.join("\n"), () => menuAdmin(p));
}

async function menuAjuda(p: Player): Promise<void> {
  const corpo = [
    "§9Como abrir o painel",
    "§f• Use o item §bPainel BedHost§f (/give @s bedhost:painel)",
    "§f• ou digite §b/bedhost:painel",
    "",
    "§9Cargos da equipe",
    `§7Dê um cargo com uma tag. Exemplo:\n§f/tag NOME add ${TAG_NIVEL[2]}\n§7Cargos: ${Object.values(NOMES_NIVEL).slice(1).join(", ")}.`,
    "§7Operadores do mundo já entram como Dono (dá para mudar nas configurações).",
    "",
    "§9Regras de segurança",
    "§7• Você só age sobre quem tem cargo menor que o seu.",
    "§7• Tudo o que a equipe faz fica no registro.",
    "§7• Cada ação confere a permissão de novo no momento de executar.",
    "",
    "§9Limitações da versão 1.0",
    "§7• Silenciar jogadores não está nesta versão (a API estável não tem evento de chat).",
    "§7• O tempo jogado conta só a partir da instalação do painel.",
    "",
    "§9Se o menu aparecer em branco",
    "§7O visual azul é um pack separado (BedPanel_RP). Se algo falhar:\n§f/tag @s add bedhost:visual_off §7(só para você)\n§7ou desligue em Configurações > Visual azul.",
  ];
  await mensagem(p, "Ajuda", corpo.join("\n"), () => menuAdmin(p));
}

