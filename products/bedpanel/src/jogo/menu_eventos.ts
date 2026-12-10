/** Eventos agendados, missões, votações: tudo o que mexe com a comunidade ao longo do tempo. */
import { world, type Player } from "@minecraft/server";
import * as ev from "../nucleo/eventos.ts";
import * as mis from "../nucleo/missoes.ts";
import * as vo from "../nucleo/votacoes.ts";
import { formatarData, formatarDuracao } from "../nucleo/texto.ts";
import * as zap from "../nucleo/zap.ts";
import { agora, auditar, exigir, kv, pode } from "./contexto.ts";
import { confirmar, erro, mensagem, menu, modal, novoModal, ok, type Botao } from "./ui.ts";
import { listaPaginada, nomeBonito, nomePorId, num } from "./util.ts";

type Voltar = () => void | Promise<void>;
const fmt = zap.formatarZap;

// ------------------------------------------------------------------ eventos
export async function menuEventos(p: Player, voltar: Voltar): Promise<void> {
  const lista = ev.listar(kv).filter((e) => e.estado === "agendado" || e.estado === "ativo");
  const gerente = pode(p, "eventos.gerenciar");
  const extras: Botao[] = gerente ? [{ texto: "§bCriar evento", icone: "mais", ao: () => criarEvento(p, voltar) }, { texto: "Eventos encerrados", icone: "historico", ao: () => encerrados(p, voltar) }] : [];
  await listaPaginada(
    p,
    "Eventos",
    lista.length ? "§7Toque em um evento para ver e se inscrever." : "§7Nenhum evento agendado.",
    lista,
    (e) => `${e.estado === "ativo" ? "§a● " : ""}${e.nome}\n§8${ev.ROTULO_TIPO[e.tipo]} · ${formatarData(e.inicio)} · ${e.participantes.length}/${e.maxParticipantes}`,
    (e) => detalheEvento(p, e.n, voltar),
    voltar,
    extras,
  );
}

async function criarEvento(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "eventos.gerenciar")) return;
  const v = await modal(
    p,
    novoModal("Criar evento")
      .textField("Nome", "Ex.: Torneio de sexta")
      .dropdown("Tipo", ev.TIPOS_EVENTO.map((t) => ev.ROTULO_TIPO[t]), { defaultValueIndex: 0 })
      .textField("Descrição (opcional)", "")
      .textField("Começa daqui a quantos minutos", "Ex.: 60", { defaultValue: "60" })
      .textField("Duração (minutos)", "Ex.: 30", { defaultValue: "30" })
      .textField("Prêmios 1º, 2º, 3º lugar (Zaps)", "100, 50, 20", { defaultValue: "100, 50, 20" })
      .textField("Máximo de participantes", "Ex.: 20", { defaultValue: "20" }),
  );
  if (!v) return menuEventos(p, voltar);
  if (!exigir(p, "eventos.gerenciar")) return;
  const premios = String(v[5] ?? "").split(",").map((x) => num(x, 0)).slice(0, 3);
  const r = ev.criar(kv, { nome: String(v[0] ?? ""), tipo: ev.TIPOS_EVENTO[Number(v[1])] ?? "torneio", descricao: String(v[2] ?? ""), inicio: agora() + num(v[3]) * 60_000, duracaoMin: num(v[4]), premios, maxParticipantes: num(v[6]) }, agora());
  if (!r.ok) erro(p, r.motivo);
  else {
    auditar(p, "eventos.gerenciar", r.valor.nome, "criou evento", true);
    world.sendMessage(`§d[Eventos] §fNovo evento: §e${r.valor.nome}§f! Começa em ${formatarDuracao(Math.round((r.valor.inicio - agora()) / 1000))}. Inscreva-se em §b/bedhost:menu§f > Eventos.`);
  }
  await menuEventos(p, voltar);
}

async function detalheEvento(p: Player, n: number, voltar: Voltar): Promise<void> {
  const e = ev.obter(kv, n);
  if (!e) return menuEventos(p, voltar);
  const inscrito = e.participantes.some((x) => x.id === p.id);
  const corpo = [
    `§f${e.nome} §8(${ev.ROTULO_TIPO[e.tipo]})`,
    e.descricao ? `§7${e.descricao}` : "",
    `§7Início: §f${formatarData(e.inicio)} §8· Duração: ${e.duracaoMin} min`,
    `§7Estado: §f${e.estado} §8· Inscritos: §f${e.participantes.length}/${e.maxParticipantes}`,
    `§7Prêmios: §e${e.premios.map((x, i) => `${i + 1}º ${x}`).join(" · ")}`,
    e.participantes.length ? `§8${e.participantes.map((x) => x.nome).join(", ")}` : "",
  ].filter(Boolean).join("\n");
  const botoes: Botao[] = [];
  if (e.estado === "agendado") {
    botoes.push({
      texto: inscrito ? "§cCancelar inscrição" : "§aInscrever-se",
      icone: "mais",
      ao: async () => {
        const r = inscrito ? ev.desinscrever(kv, n, p.id) : ev.inscrever(kv, n, { id: p.id, nome: p.name });
        if (!r.ok) erro(p, r.motivo);
        else ok(p, inscrito ? "Inscrição cancelada." : "Você está inscrito!");
        await detalheEvento(p, n, voltar);
      },
    });
  }
  if (pode(p, "eventos.gerenciar")) {
    if (e.estado === "ativo") {
      botoes.push({ texto: "§6Encerrar e premiar", icone: "mais", ao: () => premiar(p, n, voltar) });
    }
    botoes.push({
      texto: "§cCancelar evento",
      icone: "banir",
      ao: async () => {
        if (!exigir(p, "eventos.gerenciar")) return;
        if (!(await confirmar(p, "Cancelar evento", `Cancelar §f${e.nome}§r?`, "§cCancelar evento"))) return detalheEvento(p, n, voltar);
        const r = ev.cancelar(kv, n);
        if (!r.ok) erro(p, r.motivo);
        else {
          auditar(p, "eventos.gerenciar", e.nome, "cancelou", true);
          world.sendMessage(`§d[Eventos] §7O evento §f${e.nome}§7 foi cancelado.`);
        }
        await menuEventos(p, voltar);
      },
    });
  }
  await menu(p, e.nome, corpo, botoes, () => menuEventos(p, voltar));
}

async function premiar(p: Player, n: number, voltar: Voltar): Promise<void> {
  if (!exigir(p, "eventos.gerenciar")) return;
  const e = ev.obter(kv, n);
  if (!e) return menuEventos(p, voltar);
  if (!e.participantes.length) {
    erro(p, "Ninguém se inscreveu. Cancele o evento.");
    return detalheEvento(p, n, voltar);
  }
  const nomes = ["(ninguém)", ...e.participantes.map((x) => x.nome)];
  let f = novoModal(`Premiar ${e.nome}`);
  const lugares = Math.min(3, e.premios.length);
  for (let i = 0; i < lugares; i++) f = f.dropdown(`${i + 1}º lugar (${fmt(e.premios[i] ?? 0)})`, nomes, { defaultValueIndex: 0 });
  const v = await modal(p, f);
  if (!v) return detalheEvento(p, n, voltar);
  if (!exigir(p, "eventos.gerenciar")) return;
  const ids: string[] = [];
  if (lugares > 1 && Number(v[0]) === 0 && v.slice(1, lugares).some((x) => Number(x) > 0)) {
    erro(p, "Escolha o 1º lugar antes do 2º e do 3º.");
    return premiar(p, n, voltar);
  }
  for (let i = 0; i < lugares; i++) {
    const escolhido = e.participantes[Number(v[i]) - 1];
    if (escolhido) ids.push(escolhido.id);
    else break;
  }
  const r = ev.concluir(kv, n, ids);
  if (!r.ok) {
    erro(p, r.motivo);
    return detalheEvento(p, n, voltar);
  }
  for (const g of r.valor) {
    if (g.premio > 0) zap.creditar(kv, g.id, g.premio, agora(), `Evento ${e.nome} (${g.lugar}º)`, "recompensa");
    world.getAllPlayers().find((j) => j.id === g.id)?.sendMessage(`§d[Eventos] §aVocê ficou em ${g.lugar}º no ${e.nome} e ganhou §e${fmt(g.premio)}§a!`);
  }
  world.sendMessage(`§d[Eventos] §fFim de §e${e.nome}§f! ${r.valor.map((g) => `${g.lugar}º ${g.nome}`).join(", ") || "Sem vencedores."}`);
  auditar(p, "eventos.gerenciar", e.nome, "encerrou e premiou", true);
  await menuEventos(p, voltar);
}

async function encerrados(p: Player, voltar: Voltar): Promise<void> {
  const l = ev.listar(kv).filter((e) => e.estado === "encerrado" || e.estado === "cancelado").slice(-10).reverse();
  const corpo = l.length ? l.map((e) => `§f${e.nome} §8(${e.estado}) ${formatarData(e.inicio)}${e.vencedores.length ? `\n§7  ${e.vencedores.map((g) => `${g.lugar}º ${g.nome}`).join(", ")}` : ""}`).join("\n") : "§7Nenhum ainda.";
  await mensagem(p, "Eventos encerrados", corpo, () => menuEventos(p, voltar));
}

// ------------------------------------------------------------------ missões
export async function menuMissoes(p: Player, voltar: Voltar): Promise<void> {
  const est = mis.estadoDoJogador(kv, p.id, agora());
  const botoes: Botao[] = [{ texto: "Ranking de missões", icone: "equipe", ao: () => rankingMissoes(p, voltar) }];
  if (pode(p, "missoes.gerenciar")) botoes.unshift({ texto: "§bGerenciar missões", icone: "config", ao: () => missoesAdmin(p, voltar) });
  const corpo = est.length
    ? est.map((e) => `${e.completa ? "§a✔" : "§7•"} §f${e.missao.nome} §8(${mis.ROTULO_TIPO_MISSAO[e.missao.tipo]})\n§7  ${descricaoMissao(e.missao)}: §f${Math.min(e.n, e.missao.qtd)}/${e.missao.qtd} §e+${e.missao.premio}`).join("\n")
    : "§7Ainda não há missões.";
  await menu(p, "Missões", `${corpo}\n\n§8Você já concluiu ${mis.totalConcluidas(kv, p.id)} missão(ões).`, botoes, voltar);
}

const descricaoMissao = (m: mis.Missao): string => (m.objetivo === "jogar" ? "Jogar minutos" : `${mis.ROTULO_OBJETIVO[m.objetivo]} ${m.alvo === "qualquer" ? "qualquer um" : nomeBonito(m.alvo)}`);

async function rankingMissoes(p: Player, voltar: Voltar): Promise<void> {
  const r = mis.ranking(kv, 10, nomePorId);
  await mensagem(p, "Ranking de missões", r.length ? r.map((x, i) => `§e${i + 1}. §f${x.nome} §7- ${x.total} concluída(s)`).join("\n") : "§7Ninguém concluiu missões ainda.", () => menuMissoes(p, voltar));
}

async function missoesAdmin(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "missoes.gerenciar")) return;
  const lista = mis.listar(kv);
  const botoes: Botao[] = [
    { texto: "§bNova missão", icone: "mais", ao: () => novaMissao(p, voltar) },
    ...lista.map((m) => ({
      texto: `${m.ativa ? "" : "§8(desligada) "}${m.nome}\n§8${mis.ROTULO_TIPO_MISSAO[m.tipo]} · ${descricaoMissao(m)} ${m.qtd}`,
      ao: async () => {
        const acao = await menuMissao(p, m);
        if (acao === "alternar") {
          mis.alternar(kv, m.id);
          auditar(p, "missoes.gerenciar", m.nome, m.ativa ? "desligou" : "ligou", true);
        } else if (acao === "apagar") {
          mis.excluir(kv, m.id);
          auditar(p, "missoes.gerenciar", m.nome, "apagou", true);
        }
        await missoesAdmin(p, voltar);
      },
    })),
  ];
  await menu(p, "Missões (equipe)", "§7Toque em uma missão para ligar, desligar ou apagar.", botoes, () => menuMissoes(p, voltar));
}

async function menuMissao(p: Player, m: mis.Missao): Promise<"alternar" | "apagar" | "nada"> {
  let escolha: "alternar" | "apagar" | "nada" = "nada";
  await menu(p, m.nome, `§7${descricaoMissao(m)} ${m.qtd}× §8· prêmio ${m.premio} Zaps\n§7Estado: ${m.ativa ? "§aligada" : "§cdesligada"}`, [
    { texto: m.ativa ? "Desligar" : "Ligar", icone: "config", ao: () => void (escolha = "alternar") },
    { texto: "§cApagar", icone: "banir", ao: () => void (escolha = "apagar") },
  ]);
  return escolha;
}

async function novaMissao(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "missoes.gerenciar")) return;
  const tipos: mis.TipoMissao[] = ["diaria", "semanal", "especial"];
  const objs: mis.TipoObjetivo[] = ["matar", "minerar", "jogar"];
  const v = await modal(
    p,
    novoModal("Nova missão")
      .textField("Nome", "Ex.: Caçador de zumbis")
      .dropdown("Frequência", tipos.map((t) => mis.ROTULO_TIPO_MISSAO[t]), { defaultValueIndex: 0 })
      .dropdown("Objetivo", objs.map((o) => mis.ROTULO_OBJETIVO[o]), { defaultValueIndex: 0 })
      .textField("Alvo (id do mob ou bloco, ou 'qualquer')", "minecraft:zombie", { defaultValue: "qualquer" })
      .textField("Quantidade", "Ex.: 10", { defaultValue: "10" })
      .textField("Prêmio em Zaps", "Ex.: 50", { defaultValue: "50" }),
  );
  if (!v) return missoesAdmin(p, voltar);
  if (!exigir(p, "missoes.gerenciar")) return;
  const r = mis.criar(kv, { nome: String(v[0] ?? ""), tipo: tipos[Number(v[1])] ?? "diaria", objetivo: objs[Number(v[2])] ?? "matar", alvo: String(v[3] ?? "").trim() || "qualquer", qtd: num(v[4]), premio: num(v[5]) });
  if (!r.ok) erro(p, r.motivo);
  else {
    auditar(p, "missoes.gerenciar", r.valor.nome, "criou missão", true);
    ok(p, "Missão criada.");
  }
  await missoesAdmin(p, voltar);
}

// ------------------------------------------------------------------ votações
export async function menuVotacoes(p: Player, voltar: Voltar): Promise<void> {
  const lista = vo.listar(kv).slice().reverse().slice(0, 15);
  const gerente = pode(p, "votacoes.gerenciar");
  const extras: Botao[] = gerente ? [{ texto: "§bCriar votação", icone: "mais", ao: () => criarVotacao(p, voltar) }] : [];
  await listaPaginada(p, "Votações", lista.length ? "§7Toque para votar ou ver o resultado." : "§7Nenhuma votação ainda.", lista, (v) => `${v.aberta ? "§a● " : "§8"}${v.pergunta}\n§8${Object.keys(v.votos).length} voto(s)`, (v) => detalheVotacao(p, v.n, voltar), voltar, extras);
}

async function criarVotacao(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "votacoes.gerenciar")) return;
  const v = await modal(
    p,
    novoModal("Criar votação")
      .textField("Pergunta", "Ex.: Qual será o próximo evento?")
      .textField("Opções (separadas por ponto e vírgula)", "Parkour; PvP; Construção")
      .textField("Duração em minutos", "Ex.: 60", { defaultValue: "60" }),
  );
  if (!v) return menuVotacoes(p, voltar);
  if (!exigir(p, "votacoes.gerenciar")) return;
  const r = vo.criar(kv, String(v[0] ?? ""), String(v[1] ?? "").split(";").map((x) => x.trim()).filter(Boolean), num(v[2]), p.name, agora());
  if (!r.ok) erro(p, r.motivo);
  else {
    auditar(p, "votacoes.gerenciar", r.valor.pergunta, "criou votação", true);
    world.sendMessage(`§b[Votação] §f${r.valor.pergunta} §7Vote em §b/bedhost:menu§7 > Votações.`);
  }
  await menuVotacoes(p, voltar);
}

async function detalheVotacao(p: Player, n: number, voltar: Voltar): Promise<void> {
  const v = vo.obter(kv, n);
  if (!v) return menuVotacoes(p, voltar);
  const cont = vo.contagem(v);
  const total = cont.reduce((a, b) => a + b, 0);
  const meu = v.votos[p.id];
  const corpo = [`§f${v.pergunta}`, ...v.opcoes.map((o, i) => `${meu === i ? "§a▶ " : "§7  "}${o}: §f${cont[i] ?? 0} §8(${total ? Math.round(((cont[i] ?? 0) / total) * 100) : 0}%)`), "", v.aberta ? `§8Termina em ${formatarDuracao(Math.max(0, Math.round((v.fim - agora()) / 1000)))}` : "§8Votação encerrada."].join("\n");
  const botoes: Botao[] = [];
  if (v.aberta && meu === undefined) {
    v.opcoes.forEach((o, i) =>
      botoes.push({
        texto: `Votar: ${o}`,
        ao: async () => {
          const r = vo.votar(kv, n, p.id, i, agora());
          if (!r.ok) erro(p, r.motivo);
          else ok(p, `Voto em "${o}" registrado.`);
          await detalheVotacao(p, n, voltar);
        },
      }),
    );
  }
  if (v.aberta && pode(p, "votacoes.gerenciar")) {
    botoes.push({
      texto: "§6Encerrar agora",
      icone: "banir",
      ao: async () => {
        if (!exigir(p, "votacoes.gerenciar")) return;
        const r = vo.encerrar(kv, n);
        if (r.ok) {
          auditar(p, "votacoes.gerenciar", v.pergunta, "encerrou", true);
          anunciarResultado(r.valor);
        }
        await detalheVotacao(p, n, voltar);
      },
    });
  }
  await menu(p, "Votação", corpo, botoes, () => menuVotacoes(p, voltar));
}

export function anunciarResultado(v: vo.Votacao): void {
  const c = vo.contagem(v);
  const max = Math.max(...c, 0);
  const vencedoras = v.opcoes.filter((_, i) => (c[i] ?? 0) === max && max > 0);
  world.sendMessage(`§b[Votação] §fResultado de "${v.pergunta}": ${vencedoras.length ? `§e${vencedoras.join(" / ")} §7(${max} voto(s))` : "§7sem votos"}`);
}
