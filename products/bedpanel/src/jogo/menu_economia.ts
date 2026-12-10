/** Economia em Zaps: carteira, envio, ranking dos mais ricos e a parte da equipe (dar, tirar, corrigir, configurar). */
import type { Player } from "@minecraft/server";
import { Limitador } from "../nucleo/comum.ts";
import { formatarData } from "../nucleo/texto.ts";
import * as zap from "../nucleo/zap.ts";
import { agora, auditar, exigir, kv, pode } from "./contexto.ts";
import { confirmar, erro, mensagem, menu, modal, novoModal, ok, type Botao } from "./ui.ts";
import { acharJogador, nomePorId, num } from "./util.ts";
import { world } from "@minecraft/server";

type Voltar = () => void | Promise<void>;
const limite = new Limitador(5, 60_000);

const fmt = zap.formatarZap;

export async function menuCarteira(p: Player, voltar: Voltar): Promise<void> {
  const c = zap.lerConfigZap(kv);
  const botoes: Botao[] = [];
  if (c.transferencias) botoes.push({ texto: "Enviar Zaps", icone: "mais", ao: () => enviar(p, voltar) });
  botoes.push({ texto: "Extrato", icone: "historico", ao: () => extrato(p, voltar) });
  botoes.push({ texto: "Mais ricos", icone: "equipe", ao: () => rankingZaps(p, voltar) });
  await menu(p, "Carteira", `§7Seu saldo: §e${fmt(zap.saldo(kv, p.id))}${c.transferencias ? `\n§8Taxa de envio: ${c.taxa}%` : "\n§8Envios entre jogadores desligados."}`, botoes, voltar);
}

async function enviar(p: Player, voltar: Voltar): Promise<void> {
  const outros = world.getAllPlayers().filter((j) => j.id !== p.id);
  const v = await modal(
    p,
    novoModal("Enviar Zaps")
      .dropdown("Jogador online", outros.length ? outros.map((j) => j.name) : ["(ninguém online)"], { defaultValueIndex: 0 })
      .textField("Ou digite o nome", "deixe vazio para usar a lista")
      .textField("Quantidade", "Ex.: 50"),
  );
  if (!v) return menuCarteira(p, voltar);
  const digitado = String(v[1] ?? "").trim();
  const alvo = digitado ? acharJogador(digitado) : outros[Number(v[0])] ? { id: (outros[Number(v[0])] as Player).id, nome: (outros[Number(v[0])] as Player).name } : undefined;
  if (!alvo) {
    erro(p, "Não encontrei esse jogador.");
    return menuCarteira(p, voltar);
  }
  const valor = num(v[2]);
  const espera = limite.usar(p.id, agora());
  if (espera > 0) {
    erro(p, "Calma! Você enviou Zaps muitas vezes seguidas. Tente de novo em instantes.");
    return menuCarteira(p, voltar);
  }
  const cfg = zap.lerConfigZap(kv);
  const taxa = Math.ceil((valor * cfg.taxa) / 100);
  if (!(await confirmar(p, "Confirmar envio", `Enviar §e${fmt(valor)}§r para §f${alvo.nome}§r?\n§7Taxa: ${fmt(taxa)}. Você paga ${fmt(valor + taxa)}.`, "§aEnviar"))) return menuCarteira(p, voltar);
  const r = zap.transferir(kv, p.id, p.name, alvo.id, alvo.nome, valor, agora());
  if (!r.ok) {
    erro(p, r.motivo);
    return menuCarteira(p, voltar);
  }
  ok(p, `Você enviou ${fmt(r.valor.recebido)} para ${alvo.nome}.`);
  world.getAllPlayers().find((j) => j.id === alvo.id)?.sendMessage(`§a[Zaps] §f${p.name}§a te enviou §e${fmt(r.valor.recebido)}§a.`);
  await menuCarteira(p, voltar);
}

async function extrato(p: Player, voltar: Voltar): Promise<void> {
  const h = zap.historico(kv, p.id).slice(0, 12);
  const corpo = h.length ? h.map((t) => `§8${formatarData(t.t)}\n${t.v >= 0 ? "§a+" : "§c"}${t.v} §7${t.motivo}${t.com ? ` §8(${t.com})` : ""} §8→ ${t.saldo}`).join("\n") : "§7Nenhuma movimentação ainda.";
  await mensagem(p, "Extrato", `§7Saldo: §e${fmt(zap.saldo(kv, p.id))}\n\n${corpo}`, () => menuCarteira(p, voltar));
}

async function rankingZaps(p: Player, voltar: Voltar): Promise<void> {
  const r = zap.ranking(kv, 10, nomePorId);
  const corpo = r.length ? r.map((x, i) => `§e${i + 1}. §f${x.nome} §7- §e${fmt(x.saldo)}`).join("\n") : "§7Ninguém tem Zaps ainda.";
  await mensagem(p, "Mais ricos", corpo, () => menuCarteira(p, voltar));
}

/** Parte da equipe. */
export async function menuEconomiaAdmin(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "economia.gerenciar")) return;
  const c = zap.lerConfigZap(kv);
  await menu(
    p,
    "Economia",
    `§7Em circulação: §e${fmt(zap.totalCirculando(kv))}\n§7Envios: §f${c.transferencias ? "ligados" : "desligados"} §8· taxa ${c.taxa}%`,
    [
      { texto: "Dar, tirar ou ajustar saldo", icone: "mais", ao: () => ajustar(p, voltar) },
      { texto: "Configurar economia", icone: "config", ao: () => configurar(p, voltar) },
      { texto: "Movimentações recentes", icone: "historico", ao: () => movimentos(p, voltar) },
    ],
    voltar,
  );
}

async function ajustar(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "economia.gerenciar")) return;
  const v = await modal(
    p,
    novoModal("Ajustar saldo").textField("Nome do jogador", "Nome exato").dropdown("Ação", ["Dar", "Tirar", "Definir saldo"], { defaultValueIndex: 0 }).textField("Quantidade", "Ex.: 100").textField("Motivo", "Ex.: prêmio de evento"),
  );
  if (!v) return menuEconomiaAdmin(p, voltar);
  if (!exigir(p, "economia.gerenciar")) return;
  const alvo = acharJogador(String(v[0] ?? ""));
  if (!alvo) {
    erro(p, "Não encontrei esse jogador.");
    return menuEconomiaAdmin(p, voltar);
  }
  const valor = num(v[2], -1);
  const motivo = String(v[3] ?? "").trim() || "ajuste da equipe";
  const acao = Number(v[1]);
  const r = acao === 0 ? zap.creditar(kv, alvo.id, valor, agora(), motivo, "admin", p.name) : acao === 1 ? zap.debitar(kv, alvo.id, valor, agora(), motivo, "admin", p.name) : zap.corrigir(kv, alvo.id, valor, agora(), motivo, p.name);
  if (!r.ok) erro(p, r.motivo);
  else {
    auditar(p, "economia.gerenciar", alvo.nome, `${["deu", "tirou", "definiu"][acao]} ${valor} Zaps: ${motivo}`, true);
    ok(p, `${alvo.nome} agora tem ${fmt(r.valor)}.`);
  }
  await menuEconomiaAdmin(p, voltar);
}

async function configurar(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "economia.gerenciar")) return;
  const c = zap.lerConfigZap(kv);
  const v = await modal(
    p,
    novoModal("Configurar economia")
      .toggle("Jogadores podem enviar Zaps entre si", { defaultValue: c.transferencias })
      .slider("Taxa de envio (%)", 0, 50, { defaultValue: c.taxa, valueStep: 1 })
      .textField("Máximo por envio", "Ex.: 100000", { defaultValue: String(c.maxTransferencia) })
      .textField("Saldo inicial de quem entra pela 1ª vez", "Ex.: 0", { defaultValue: String(c.saldoInicial) }),
  );
  if (!v) return menuEconomiaAdmin(p, voltar);
  if (!exigir(p, "economia.gerenciar")) return;
  const novo: zap.ConfigZap = { transferencias: v[0] === true, taxa: Number(v[1]), maxTransferencia: Math.max(1, num(v[2], c.maxTransferencia)), saldoInicial: Math.max(0, num(v[3], c.saldoInicial)) };
  if (!zap.gravarConfigZap(kv, novo)) erro(p, "Não consegui gravar.");
  else {
    auditar(p, "economia.gerenciar", undefined, `config: envios=${novo.transferencias} taxa=${novo.taxa}% max=${novo.maxTransferencia}`, true);
    ok(p, "Economia configurada.");
  }
  await menuEconomiaAdmin(p, voltar);
}

async function movimentos(p: Player, voltar: Voltar): Promise<void> {
  const h = zap.historicoGlobal(kv, 15);
  const corpo = h.length ? h.map((x) => `§8${formatarData(x.t)} §7${x.tipo}\n§f${x.de} §7→ §f${x.para} §e${x.valor} §8${x.nota}`).join("\n") : "§7Nada ainda.";
  await mensagem(p, "Movimentações", corpo, () => menuEconomiaAdmin(p, voltar));
}

export const podeGerenciarEconomia = (p: Player): boolean => pode(p, "economia.gerenciar");
