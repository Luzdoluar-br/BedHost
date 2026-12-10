/** Ações de moderação. Cada uma confere permissão e hierarquia de novo na hora de executar. */
import { world, type Player } from "@minecraft/server";
import * as bans from "../nucleo/banimentos.ts";
import * as hist from "../nucleo/historico.ts";
import { podeAgirSobre, type Acao } from "../nucleo/niveis.ts";
import { DURACOES_BAN, formatarData, paraComando, sanitizar } from "../nucleo/texto.ts";
import { agora, auditar, exigir, jogadorOnline, kv, nivelDe, nivelPorId } from "./contexto.ts";
import { confirmar, erro, modal, novoModal, ok } from "./ui.ts";

export interface Alvo {
  id: string;
  nome: string;
}

/** Confere permissão da ação, que o alvo não seja o próprio ator e que o cargo do ator seja maior que o do alvo. */
function autorizado(ator: Player, alvo: Alvo, acao: Acao): boolean {
  if (!exigir(ator, acao)) return false;
  if (alvo.id === ator.id) {
    erro(ator, "Você não pode fazer isso consigo mesmo.");
    return false;
  }
  if (!podeAgirSobre(nivelDe(ator), nivelPorId(alvo.id))) {
    erro(ator, "Você só pode agir sobre quem tem um cargo menor que o seu.");
    return false;
  }
  return true;
}

/** Expulsa pelo comando do jogo. Devolve false se o jogo não executou. */
export function expulsarAgora(alvo: Player, motivo: string): boolean {
  const nome = paraComando(alvo.name, 32);
  if (!nome) return false;
  try {
    const r = alvo.dimension.runCommand(`kick "${nome}" ${paraComando(motivo, 120)}`);
    return r.successCount > 0;
  } catch (e) {
    console.warn(`[BedPanel] kick falhou: ${e}`);
    return false;
  }
}

async function pedirMotivo(ator: Player, titulo: string, extra?: { duracao: boolean; expulsarAgora: boolean }): Promise<{ motivo: string; duracaoS: number; expulsar: boolean } | undefined> {
  const f = novoModal(titulo).textField("Motivo (aparece para o jogador e no histórico)", "Ex.: xingamento no chat", { defaultValue: "" });
  if (extra?.duracao) f.dropdown("Duração", DURACOES_BAN.map((d) => d.rotulo), { defaultValueIndex: 1 });
  if (extra?.expulsarAgora) f.toggle("Expulsar agora, se estiver online", { defaultValue: true });
  const v = await modal(ator, f);
  if (!v) return undefined;
  const motivo = sanitizar(v[0], 120);
  if (motivo.length < 3) {
    erro(ator, "Escreva um motivo (pelo menos 3 letras).");
    return undefined;
  }
  let i = 1;
  const duracaoS = extra?.duracao ? (DURACOES_BAN[Number(v[i++])]?.segundos ?? 0) : 0;
  const expulsar = extra?.expulsarAgora ? v[i] === true : false;
  return { motivo, duracaoS, expulsar };
}

export async function advertir(ator: Player, alvo: Alvo): Promise<void> {
  if (!autorizado(ator, alvo, "mod.advertir")) return;
  const r = await pedirMotivo(ator, `Advertir ${alvo.nome}`);
  if (!r || !autorizado(ator, alvo, "mod.advertir")) return;
  hist.adicionar(kv, alvo.id, { t: agora(), tipo: "advertencia", motivo: r.motivo, por: ator.name });
  auditar(ator, "mod.advertir", alvo.nome, r.motivo, true);
  const online = jogadorOnline(alvo.id);
  if (online) {
    online.sendMessage(`§e[Aviso da equipe] §fVocê recebeu uma advertência: §7${r.motivo}`);
    online.onScreenDisplay.setTitle("§eAdvertência", { subtitle: `§7${r.motivo}`, fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 20 });
  }
  ok(ator, `${alvo.nome} foi advertido (${hist.contar(kv, alvo.id, "advertencia")} no total).`);
}

export async function expulsar(ator: Player, alvo: Alvo): Promise<void> {
  if (!autorizado(ator, alvo, "mod.expulsar")) return;
  const online = jogadorOnline(alvo.id);
  if (!online) {
    erro(ator, `${alvo.nome} não está online.`);
    return;
  }
  const r = await pedirMotivo(ator, `Expulsar ${alvo.nome}`);
  if (!r || !autorizado(ator, alvo, "mod.expulsar")) return;
  if (!(await confirmar(ator, "Expulsar", `Expulsar §f${alvo.nome}§r agora?\n§7Motivo: ${r.motivo}`))) return;
  const jogador = jogadorOnline(alvo.id);
  if (!jogador) return erro(ator, `${alvo.nome} saiu antes.`);
  if (!expulsarAgora(jogador, `Expulso: ${r.motivo}`)) return erro(ator, "O jogo não aceitou o comando de expulsar (veja se o mundo permite).");
  hist.adicionar(kv, alvo.id, { t: agora(), tipo: "expulsao", motivo: r.motivo, por: ator.name });
  auditar(ator, "mod.expulsar", alvo.nome, r.motivo, true);
  ok(ator, `${alvo.nome} foi expulso.`);
}

export async function banir(ator: Player, alvo: Alvo): Promise<void> {
  if (!autorizado(ator, alvo, "mod.banir")) return;
  if (bans.consultar(kv, alvo.id, agora())) return erro(ator, `${alvo.nome} já está banido.`);
  const r = await pedirMotivo(ator, `Banir ${alvo.nome}`, { duracao: true, expulsarAgora: true });
  if (!r || !autorizado(ator, alvo, "mod.banir")) return;
  const quandoAcaba = r.duracaoS === 0 ? "permanente" : `até ${formatarData(agora() + r.duracaoS * 1000)}`;
  if (!(await confirmar(ator, "Banir", `Banir §f${alvo.nome}§r (${quandoAcaba})?\n§7Motivo: ${r.motivo}`, "§cBanir"))) return;
  const ate = r.duracaoS === 0 ? 0 : agora() + r.duracaoS * 1000;
  if (!bans.banir(kv, { id: alvo.id, nome: alvo.nome, motivo: r.motivo, por: ator.name, quando: agora(), ate })) return erro(ator, "Não consegui gravar o banimento.");
  hist.adicionar(kv, alvo.id, { t: agora(), tipo: "banimento", motivo: r.motivo, por: ator.name, ate });
  auditar(ator, "mod.banir", alvo.nome, `${r.motivo} (${quandoAcaba})`, true);
  ok(ator, `${alvo.nome} foi banido (${quandoAcaba}).`);
  const online = jogadorOnline(alvo.id);
  if (online && r.expulsar) expulsarAgora(online, mensagemBan({ id: alvo.id, nome: alvo.nome, motivo: r.motivo, por: ator.name, quando: agora(), ate }));
}

export async function desbanir(ator: Player, alvo: Alvo): Promise<void> {
  if (!exigir(ator, "mod.desbanir")) return;
  if (!bans.consultar(kv, alvo.id, agora())) return erro(ator, `${alvo.nome} não está banido.`);
  if (!(await confirmar(ator, "Desbanir", `Desbanir §f${alvo.nome}§r?`))) return;
  if (!exigir(ator, "mod.desbanir")) return;
  if (!bans.desbanir(kv, alvo.id)) return erro(ator, "O banimento já tinha sido removido.");
  hist.adicionar(kv, alvo.id, { t: agora(), tipo: "desbanimento", motivo: "Banimento removido", por: ator.name });
  auditar(ator, "mod.desbanir", alvo.nome, undefined, true);
  ok(ator, `${alvo.nome} foi desbanido.`);
}

/** Texto único (o comando kick não aceita quebra de linha) mostrado a quem tenta entrar banido. */
export function mensagemBan(b: bans.Banimento): string {
  const ate = b.ate === 0 ? "permanente" : `até ${formatarData(b.ate)}`;
  return `Banido (${ate}). Motivo: ${b.motivo}`;
}

/** Garante que ninguém banido fique no mundo (usado na entrada). */
export function aplicarBanimentoSeHouver(jogador: Player): boolean {
  const b = bans.consultar(kv, jogador.id, agora());
  if (!b) return false;
  if (!expulsarAgora(jogador, mensagemBan(b))) {
    console.warn(`[BedPanel] não consegui expulsar o banido ${jogador.name}`);
    for (const p of world.getAllPlayers()) if (p.id !== jogador.id && nivelDe(p) > 0) p.sendMessage(`§c[BedPanel] ${jogador.name} está banido mas o jogo não aceitou expulsá-lo.`);
  }
  return true;
}
