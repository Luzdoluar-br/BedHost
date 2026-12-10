import { world, type Player } from "@minecraft/server";
import * as den from "../nucleo/denuncias.ts";
import { formatarData } from "../nucleo/texto.ts";
import { agora, auditar, exigir, kv, pode } from "./contexto.ts";
import { confirmar, erro, mensagem, menu, modal, novoModal, ok, type Botao } from "./ui.ts";

/** Qualquer jogador pode denunciar. A denúncia vai para a equipe, que analisa no painel. */
export async function denunciar(p: Player): Promise<void> {
  const outros = world.getAllPlayers().filter((j) => j.id !== p.id);
  if (!outros.length) return erro(p, "Não há outros jogadores online para denunciar.");
  const lista = outros.slice(0, 40);
  const v = await modal(
    p,
    novoModal("Denunciar jogador")
      .dropdown("Quem você quer denunciar?", lista.map((j) => j.name))
      .textField("O que aconteceu?", "Ex.: xingou no chat, usou hack", { defaultValue: "" }),
  );
  if (!v) return;
  const alvo = lista[typeof v[0] === "number" ? v[0] : -1];
  if (!alvo) return erro(p, "Escolha um jogador da lista.");
  const r = den.criar(kv, { t: agora(), aid: p.id, autor: p.name, did: alvo.id, alvo: alvo.name, motivo: typeof v[1] === "string" ? v[1] : "" });
  if (!r.ok) return erro(p, r.motivo);
  ok(p, "Denúncia enviada. A equipe vai analisar. Obrigado!");
  for (const j of world.getAllPlayers()) {
    if (j.id !== p.id && pode(j, "denuncias.ver")) j.sendMessage(`§9[BedPanel]§f Nova denúncia §7#${r.denuncia.n}§f contra §e${r.denuncia.alvo}§f. Abra o painel para ver.`);
  }
}

export async function menuDenuncias(p: Player, voltar: () => void | Promise<void>): Promise<void> {
  if (!exigir(p, "denuncias.ver")) return;
  const abertas = den.listar(kv, "aberta");
  const botoes: Botao[] = abertas.slice(0, 20).map((d) => ({ texto: `#${d.n} §f${d.alvo} §8(${d.autor})`, icone: "aviso", ao: () => detalhe(p, d.n, () => menuDenuncias(p, voltar)) }));
  botoes.push({ texto: "Já analisadas", icone: "historico", ao: () => encerradas(p, () => menuDenuncias(p, voltar)) });
  await menu(p, "Denúncias", abertas.length ? `§7${abertas.length} aguardando análise${abertas.length > 20 ? " (mostrando 20)" : ""}.` : "§7Nenhuma denúncia aguardando.", botoes, voltar);
}

async function detalhe(p: Player, n: number, voltar: () => void | Promise<void>): Promise<void> {
  const d = den.obter(kv, n);
  if (!d) return voltar();
  const corpo = [`§7Contra: §f${d.alvo}`, `§7Feita por: §f${d.autor} §8(${formatarData(d.t)})`, `§7Motivo: §f${d.motivo}`, d.estado === "aberta" ? "" : `§7${d.estado === "resolvida" ? "Resolvida" : "Rejeitada"} por §f${d.por ?? "?"}`]
    .filter(Boolean)
    .join("\n");
  const botoes: Botao[] = [];
  if (d.estado === "aberta" && pode(p, "denuncias.resolver")) {
    botoes.push({ texto: "§aMarcar como resolvida", icone: "desbanir", ao: () => fechar(p, n, "resolvida", voltar) });
    botoes.push({ texto: "§7Rejeitar (sem motivo)", icone: "banir", ao: () => fechar(p, n, "rejeitada", voltar) });
  }
  await menu(p, `Denúncia #${n}`, corpo, botoes, voltar);
}

async function fechar(p: Player, n: number, estado: "resolvida" | "rejeitada", voltar: () => void | Promise<void>): Promise<void> {
  if (!exigir(p, "denuncias.resolver")) return;
  if (!(await confirmar(p, "Encerrar denúncia", `Marcar a denúncia #${n} como §f${estado}§r?`))) return;
  const d = den.encerrar(kv, n, estado, p.name, agora());
  if (!d) {
    erro(p, "Essa denúncia já foi encerrada.");
    return voltar();
  }
  auditar(p, "denuncias.resolver", d.alvo, `#${n} ${estado}`);
  ok(p, `Denúncia #${n} ${estado}.`);
  await voltar();
}

async function encerradas(p: Player, voltar: () => void | Promise<void>): Promise<void> {
  const l = [...den.listar(kv, "resolvida"), ...den.listar(kv, "rejeitada")].sort((a, b) => b.n - a.n).slice(0, 15);
  const corpo = l.length ? l.map((d) => `§8#${d.n} §f${d.alvo} §7· ${d.estado} §8por ${d.por ?? "?"}`).join("\n") : "§7Nada por aqui ainda.";
  await mensagem(p, "Denúncias analisadas", corpo, voltar);
}
