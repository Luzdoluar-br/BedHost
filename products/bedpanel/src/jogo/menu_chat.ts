/** Tela de configuração do BedChat dentro do painel. O BedChat manda a configuração atual; aqui se edita e devolve a nova (ele valida de novo). */
import { system, world, type Player } from "@minecraft/server";
import { EVENTO_CHAT_CONFIG, EVENTO_CHAT_CONFIG_NOVA, EVENTO_CHAT_HISTORICO, enviarGrande } from "../../../../packages/contracts/src/index.ts";
import { sanearConfig, formatoValido, FORMATO_PADRAO, type ConfigChat } from "../../../bedchat/src/nucleo/config.ts";
import { listar as listarRanks } from "../nucleo/ranks.ts";
import { formatarData } from "../nucleo/texto.ts";
import { auditar, exigir, kv } from "./contexto.ts";
import { erro, mensagem, menu, modal, novoModal, ok } from "./ui.ts";

type Voltar = () => void | Promise<void>;
const VARS = "{player} {rank} {glyph} {tag} {rankcolor} {prefix} {message} {clan} {world} {time}";

/** Pede a configuração ao BedChat; a resposta chega por script event e abre a tela (ver abrirConfigChat). */
export function pedirConfigChat(p: Player): void {
  system.sendScriptEvent(EVENTO_CHAT_CONFIG, p.id);
}

export function pedirHistoricoChat(p: Player): void {
  system.sendScriptEvent(EVENTO_CHAT_HISTORICO, p.id);
}

function salvar(p: Player, nova: ConfigChat, nota: string): void {
  enviarGrande((i, m) => system.sendScriptEvent(i, m), (fn, k) => void system.runTimeout(fn, k), EVENTO_CHAT_CONFIG_NOVA, JSON.stringify({ por: p.name, config: nova }));
  auditar(p, "integracoes.ver", "BedChat", nota, true);
  ok(p, "Configuração do chat enviada.");
}

export async function abrirConfigChat(jogadorId: string, bruto: unknown, voltar: Voltar): Promise<void> {
  const p = world.getAllPlayers().find((j) => j.id === jogadorId);
  if (!p || !exigir(p, "integracoes.ver")) return;
  const c = sanearConfig(bruto);
  await menu(
    p,
    "Chat (BedChat)",
    `§7${c.ativo ? "§aLigado" : "§cDesligado"}§7 · formato global: §f${c.formato}\n§8Variáveis: ${VARS}`,
    [
      { texto: "Formato global e opções", icone: "config", ao: () => formGlobal(p, c, voltar) },
      { texto: "Formato por rank", icone: "equipe", ao: () => formPorRank(p, c, voltar) },
      { texto: "Formato por jogador", icone: "jogadores", ao: () => formPorJogador(p, c, voltar) },
      { texto: "Canais", icone: "mundo", ao: () => formCanais(p, c, voltar) },
      { texto: "Filtro de palavras", icone: "banir", ao: () => formFiltro(p, c, voltar) },
      { texto: "Anti-spam e modo lento", icone: "aviso", ao: () => formAntispam(p, c, voltar) },
      { texto: "Histórico recente", icone: "historico", ao: () => void pedirHistoricoChat(p) },
    ],
    voltar,
  );
}

async function formGlobal(p: Player, c: ConfigChat, voltar: Voltar): Promise<void> {
  const v = await modal(
    p,
    novoModal("Formato global")
      .toggle("Chat do BedChat ligado", { defaultValue: c.ativo })
      .textField("Formato", FORMATO_PADRAO, { defaultValue: c.formato, tooltip: `Precisa ter {message}. ${VARS}` })
      .toggle("Destacar menções (@nome)", { defaultValue: c.mencoes })
      .toggle("Mensagens privadas (/bedchat:msg)", { defaultValue: c.mensagemPrivada })
      .toggle("Enviar o chat global ao Discord", { defaultValue: c.discord }),
  );
  if (!v || !exigir(p, "integracoes.ver")) return voltar();
  const formato = String(v[1] ?? "");
  if (!formatoValido(formato)) {
    erro(p, "O formato precisa ter {message} e no máximo 160 letras.");
    return voltar();
  }
  salvar(p, { ...c, ativo: v[0] === true, formato, mencoes: v[2] === true, mensagemPrivada: v[3] === true, discord: v[4] === true }, "formato global");
  await voltar();
}

async function formPorRank(p: Player, c: ConfigChat, voltar: Voltar): Promise<void> {
  const ranks = listarRanks(kv);
  const v = await modal(p, novoModal("Formato por rank").dropdown("Rank", ranks.map((r) => r.nome), { defaultValueIndex: 0 }).textField("Formato (vazio = usar o global)", "{glyph} {player} » {message}"));
  if (!v || !exigir(p, "integracoes.ver")) return voltar();
  const r = ranks[Number(v[0])];
  if (!r) return voltar();
  const f = String(v[1] ?? "").trim();
  const mapa = { ...c.formatosPorRank };
  if (!f) delete mapa[r.id];
  else if (!formatoValido(f)) {
    erro(p, "O formato precisa ter {message}.");
    return voltar();
  } else mapa[r.id] = f;
  salvar(p, { ...c, formatosPorRank: mapa }, `formato do rank ${r.nome}`);
  await voltar();
}

async function formPorJogador(p: Player, c: ConfigChat, voltar: Voltar): Promise<void> {
  const v = await modal(p, novoModal("Formato por jogador").textField("Nome do jogador", "Nome exato").textField("Formato (vazio = remover)", "{player} diz: {message}"));
  if (!v || !exigir(p, "integracoes.ver")) return voltar();
  const nome = String(v[0] ?? "").trim().toLowerCase();
  const f = String(v[1] ?? "").trim();
  if (!nome) return voltar();
  const mapa = { ...c.formatosPorJogador };
  if (!f) delete mapa[nome];
  else if (!formatoValido(f)) {
    erro(p, "O formato precisa ter {message}.");
    return voltar();
  } else mapa[nome] = f;
  salvar(p, { ...c, formatosPorJogador: mapa }, `formato do jogador ${nome}`);
  await voltar();
}

async function formCanais(p: Player, c: ConfigChat, voltar: Voltar): Promise<void> {
  const k = c.canais;
  const v = await modal(
    p,
    novoModal("Canais")
      .toggle("Local (~)", { defaultValue: k.local })
      .slider("Alcance do local (blocos)", 8, 256, { defaultValue: Math.min(256, k.raioLocal), valueStep: 8 })
      .toggle("Clã (#)", { defaultValue: k.cla })
      .toggle("VIP (+)", { defaultValue: k.vip })
      .toggle("Ajuda (?)", { defaultValue: k.ajuda })
      .toggle("Equipe ($)", { defaultValue: k.staff })
      .toggle("Anúncios (*, só equipe)", { defaultValue: k.anuncios }),
  );
  if (!v || !exigir(p, "integracoes.ver")) return voltar();
  salvar(p, { ...c, canais: { local: v[0] === true, raioLocal: Number(v[1]), cla: v[2] === true, vip: v[3] === true, ajuda: v[4] === true, staff: v[5] === true, anuncios: v[6] === true } }, "canais");
  await voltar();
}

async function formFiltro(p: Player, c: ConfigChat, voltar: Voltar): Promise<void> {
  const v = await modal(
    p,
    novoModal("Filtro de palavras")
      .toggle("Filtro ligado", { defaultValue: c.filtro.ativo })
      .textField("Palavras proibidas, separadas por vírgula", "palavra1, palavra2", { defaultValue: c.filtro.palavras.join(", ") })
      .dropdown("Quando achar", ["Trocar por ****", "Bloquear a mensagem"], { defaultValueIndex: c.filtro.acao === "bloquear" ? 1 : 0 }),
  );
  if (!v || !exigir(p, "integracoes.ver")) return voltar();
  const palavras = String(v[1] ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  salvar(p, { ...c, filtro: { ativo: v[0] === true, palavras, acao: Number(v[2]) === 1 ? "bloquear" : "censurar" } }, "filtro de palavras");
  await voltar();
}

async function formAntispam(p: Player, c: ConfigChat, voltar: Voltar): Promise<void> {
  const a = c.antispam;
  const v = await modal(
    p,
    novoModal("Anti-spam")
      .toggle("Anti-spam ligado", { defaultValue: a.ativo })
      .slider("Mensagens permitidas na janela", 2, 30, { defaultValue: a.maxMensagens, valueStep: 1 })
      .slider("Janela (segundos)", 2, 60, { defaultValue: Math.min(60, a.janelaSeg), valueStep: 1 })
      .toggle("Bloquear mensagem repetida", { defaultValue: a.bloquearRepetidas })
      .slider("Máximo de MAIÚSCULAS (%)", 30, 100, { defaultValue: a.maxMaiusculasPct, valueStep: 5 })
      .slider("Modo lento (segundos entre mensagens, 0 = desligado)", 0, 60, { defaultValue: Math.min(60, c.lentoSeg), valueStep: 1 }),
  );
  if (!v || !exigir(p, "integracoes.ver")) return voltar();
  salvar(p, { ...c, antispam: { ativo: v[0] === true, maxMensagens: Number(v[1]), janelaSeg: Number(v[2]), bloquearRepetidas: v[3] === true, maxMaiusculasPct: Number(v[4]) }, lentoSeg: Number(v[5]) }, "anti-spam");
  await voltar();
}

export async function mostrarHistoricoChat(jogadorId: string, itens: { t: number; jogador: string; canal: string; texto: string }[]): Promise<void> {
  const p = world.getAllPlayers().find((j) => j.id === jogadorId);
  if (!p || !exigir(p, "integracoes.ver")) return;
  const corpo = itens.length ? itens.slice(-25).reverse().map((e) => `§8${formatarData(e.t)} §7[${e.canal}] §f${e.jogador}§7: ${e.texto}`).join("\n") : "§7Nada ainda.";
  await mensagem(p, "Histórico do chat", corpo, () => pedirConfigChat(p));
}
