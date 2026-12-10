/** Clãs: criar, convidar, pedidos, papéis, banco, aliados/rivais, e a parte da equipe. */
import { world, type Player } from "@minecraft/server";
import * as cla from "../nucleo/cla.ts";
import { formatarData } from "../nucleo/texto.ts";
import * as zap from "../nucleo/zap.ts";
import { agora, auditar, exigir, kv } from "./contexto.ts";
import { confirmar, erro, mensagem, menu, modal, novoModal, ok, type Botao } from "./ui.ts";
import { acharJogador, listaPaginada, num } from "./util.ts";

type Voltar = () => void | Promise<void>;
const fmt = zap.formatarZap;

const CORES: { cod: string; nome: string }[] = [
  { cod: "c", nome: "Vermelho" }, { cod: "6", nome: "Dourado" }, { cod: "e", nome: "Amarelo" }, { cod: "a", nome: "Verde" },
  { cod: "b", nome: "Ciano" }, { cod: "9", nome: "Azul" }, { cod: "d", nome: "Rosa" }, { cod: "5", nome: "Roxo" }, { cod: "f", nome: "Branco" }, { cod: "7", nome: "Cinza" },
];

const etiqueta = (c: cla.Cla): string => `§${c.cor}[${c.tag}] ${c.nome}§r`;
const online = (id: string): Player | undefined => world.getAllPlayers().find((x) => x.id === id);
const avisarMembros = (c: cla.Cla, texto: string, exceto?: string): void => {
  for (const m of c.membros) if (m.id !== exceto) online(m.id)?.sendMessage(`§${c.cor}[${c.tag}]§r §7${texto}`);
};

export async function menuCla(p: Player, voltar: Voltar): Promise<void> {
  const meu = cla.claDe(kv, p.id);
  if (!meu) return semCla(p, voltar);
  const papel = cla.papelDe(meu, p.id) ?? "recruta";
  const botoes: Botao[] = [
    { texto: "Membros", icone: "jogadores", ao: () => membros(p, meu.id, voltar) },
    { texto: `Banco §8(${fmt(meu.banco)})`, icone: "mais", ao: () => banco(p, meu.id, voltar) },
  ];
  if (["oficial", "vice", "lider"].includes(papel)) {
    botoes.push({ texto: "Convidar jogador", icone: "mais", ao: () => convidar(p, meu.id, voltar) });
    botoes.push({ texto: `Pedidos de entrada${meu.solicitacoes.length ? ` §e(${meu.solicitacoes.length})` : ""}`, icone: "aviso", ao: () => pedidos(p, meu.id, voltar) });
  }
  botoes.push({ texto: "Histórico do clã", icone: "historico", ao: () => historico(p, meu.id, voltar) });
  botoes.push({ texto: "Todos os clãs", icone: "equipe", ao: () => listaClas(p, voltar, () => menuCla(p, voltar)) });
  if (papel === "lider") botoes.push({ texto: "Gerenciar clã", icone: "config", ao: () => gerenciar(p, meu.id, voltar) });
  botoes.push({ texto: "§cSair do clã", icone: "banir", ao: () => sair(p, meu.id, voltar) });
  const corpo = [`${etiqueta(meu)} §8· nível §f${cla.nivelDoCla(meu.xp)}`, `§7${meu.descricao || "Sem descrição."}`, `§7Seu papel: §f${cla.ROTULO_PAPEL[papel]} §8· Membros: §f${meu.membros.length}/${cla.maxMembros(meu)}`].join("\n");
  await menu(p, "Meu clã", corpo, botoes, voltar);
}

async function semCla(p: Player, voltar: Voltar): Promise<void> {
  const convites = cla.convitesPendentes(kv, p.id, agora());
  const botoes: Botao[] = [{ texto: "§bCriar um clã", icone: "mais", ao: () => criar(p, voltar) }];
  if (convites.length) botoes.push({ texto: `Convites recebidos §e(${convites.length})`, icone: "aviso", ao: () => meusConvites(p, voltar) });
  botoes.push({ texto: "Ver clãs e pedir entrada", icone: "equipe", ao: () => listaClas(p, voltar, () => semCla(p, voltar)) });
  await menu(p, "Clãs", "§7Você ainda não está em um clã.", botoes, voltar);
}

async function criar(p: Player, voltar: Voltar): Promise<void> {
  const v = await modal(
    p,
    novoModal("Criar clã")
      .textField("Nome (3 a 16 letras)", "Ex.: Lobos")
      .textField("Tag (2 a 5 letras)", "Ex.: LOB")
      .dropdown("Cor", CORES.map((c) => c.nome), { defaultValueIndex: 0 })
      .textField("Descrição (opcional)", "Ex.: O clã mais forte"),
  );
  if (!v) return semCla(p, voltar);
  const r = cla.criar(kv, { id: p.id, nome: p.name }, { nome: String(v[0] ?? ""), tag: String(v[1] ?? ""), cor: CORES[Number(v[2])]?.cod ?? "f", descricao: String(v[3] ?? "") }, agora());
  if (!r.ok) {
    erro(p, r.motivo);
    return semCla(p, voltar);
  }
  ok(p, `Clã ${r.valor.nome} criado! Você é o líder.`);
  world.sendMessage(`§6[Clãs] §f${p.name}§7 fundou o clã ${etiqueta(r.valor)}§7!`);
  await menuCla(p, voltar);
}

async function meusConvites(p: Player, voltar: Voltar): Promise<void> {
  const convites = cla.convitesPendentes(kv, p.id, agora());
  const botoes: Botao[] = [];
  for (const c of convites) {
    const alvo = cla.obter(kv, c.cla);
    if (!alvo) continue;
    botoes.push({
      texto: `${etiqueta(alvo)}\n§8convite de ${c.por}`,
      ao: async () => {
        if (await confirmar(p, "Convite", `Entrar no clã ${etiqueta(alvo)}?`, "§aEntrar", "§cRecusar")) {
          const r = cla.aceitarConvite(kv, { id: p.id, nome: p.name }, alvo.id, agora());
          if (!r.ok) erro(p, r.motivo);
          else {
            ok(p, `Você entrou no clã ${alvo.nome}.`);
            avisarMembros(r.valor, `${p.name} entrou no clã.`, p.id);
            return menuCla(p, voltar);
          }
        } else cla.recusarConvite(kv, p.id, alvo.id, agora());
        await semCla(p, voltar);
      },
    });
  }
  await menu(p, "Convites", botoes.length ? "§7Escolha um convite." : "§7Nenhum convite.", botoes, () => semCla(p, voltar));
}

async function listaClas(p: Player, voltar: Voltar, aqui: Voltar): Promise<void> {
  const todos = cla.listar(kv);
  await listaPaginada(p, "Clãs", todos.length ? "§7Ordenados por XP." : "§7Nenhum clã criado ainda.", todos, (c) => `${etiqueta(c)}\n§8nível ${cla.nivelDoCla(c.xp)} · ${c.membros.length} membro(s)`, (c) => detalheCla(p, c.id, aqui, voltar), voltar);
}

async function detalheCla(p: Player, id: string, aqui: Voltar, voltar: Voltar): Promise<void> {
  const c = cla.obter(kv, id);
  if (!c) return aqui();
  const lider = c.membros.find((m) => m.papel === "lider");
  const nomesDe = (ids: string[]): string => ids.map((i) => cla.obter(kv, i)).filter((x): x is cla.Cla => !!x).map((x) => x.tag).join(", ") || "—";
  const corpo = [etiqueta(c), `§7${c.descricao || "Sem descrição."}`, `§7Líder: §f${lider?.nome ?? "?"} §8· Membros: §f${c.membros.length}/${cla.maxMembros(c)} §8· Nível §f${cla.nivelDoCla(c.xp)}`, `§7Aliados: §f${nomesDe(c.aliados)}`, `§7Rivais: §f${nomesDe(c.rivais)}`, `§8Fundado em ${formatarData(c.criado)}`].join("\n");
  const botoes: Botao[] = [];
  if (!cla.claDe(kv, p.id)) {
    botoes.push({
      texto: "Pedir para entrar",
      icone: "mais",
      ao: async () => {
        const r = cla.solicitarEntrada(kv, { id: p.id, nome: p.name }, c.id, agora());
        if (!r.ok) erro(p, r.motivo);
        else {
          ok(p, "Pedido enviado. Os líderes do clã foram avisados.");
          avisarMembros(c, `${p.name} pediu para entrar no clã.`);
        }
        await aqui();
      },
    });
  }
  await menu(p, c.nome, corpo, botoes, () => listaClas(p, voltar, aqui));
}

async function membros(p: Player, id: string, voltar: Voltar): Promise<void> {
  const c = cla.obter(kv, id);
  if (!c) return menuCla(p, voltar);
  const meuPapel = cla.papelDe(c, p.id) ?? "recruta";
  const ordem = [...c.membros].sort((a, b) => cla.PAPEIS.indexOf(b.papel) - cla.PAPEIS.indexOf(a.papel));
  await listaPaginada(p, "Membros", `§7${c.membros.length}/${cla.maxMembros(c)}`, ordem, (m) => `${m.nome}${online(m.id) ? " §a●" : ""}\n§8${cla.ROTULO_PAPEL[m.papel]}`, (m) => acoesMembro(p, c.id, m, meuPapel, voltar), () => menuCla(p, voltar));
}

async function acoesMembro(p: Player, claId: string, m: cla.Membro, meuPapel: cla.Papel, voltar: Voltar): Promise<void> {
  const botoes: Botao[] = [];
  const meuRank = cla.PAPEIS.indexOf(meuPapel);
  const dele = cla.PAPEIS.indexOf(m.papel);
  if (m.id !== p.id && meuRank > dele && meuRank >= cla.PAPEIS.indexOf("oficial")) {
    botoes.push({
      texto: "§cExpulsar",
      icone: "banir",
      ao: async () => {
        if (!(await confirmar(p, "Expulsar", `Expulsar §f${m.nome}§r do clã?`, "§cExpulsar"))) return membros(p, claId, voltar);
        const r = cla.expulsar(kv, claId, p.id, m.id, agora());
        if (!r.ok) erro(p, r.motivo);
        else {
          online(m.id)?.sendMessage("§c[Clãs] Você foi expulso do clã.");
          ok(p, `${m.nome} foi expulso.`);
        }
        await membros(p, claId, voltar);
      },
    });
  }
  if (m.id !== p.id && meuRank >= cla.PAPEIS.indexOf("vice") && meuRank > dele) {
    for (const papel of cla.PAPEIS.filter((x) => x !== "lider" && x !== m.papel && cla.PAPEIS.indexOf(x) < meuRank)) {
      botoes.push({
        texto: `Tornar ${cla.ROTULO_PAPEL[papel]}`,
        icone: "equipe",
        ao: async () => {
          const r = cla.mudarPapel(kv, claId, p.id, m.id, papel, agora());
          if (!r.ok) erro(p, r.motivo);
          else ok(p, `${m.nome} agora é ${cla.ROTULO_PAPEL[papel]}.`);
          await membros(p, claId, voltar);
        },
      });
    }
  }
  await menu(p, m.nome, `§7${cla.ROTULO_PAPEL[m.papel]} §8· no clã desde ${formatarData(m.desde)}`, botoes, () => membros(p, claId, voltar));
}

async function convidar(p: Player, claId: string, voltar: Voltar): Promise<void> {
  const livres = world.getAllPlayers().filter((j) => j.id !== p.id && !cla.claDe(kv, j.id));
  const v = await modal(p, novoModal("Convidar jogador").dropdown("Jogador online sem clã", livres.length ? livres.map((j) => j.name) : ["(ninguém disponível)"], { defaultValueIndex: 0 }).textField("Ou digite o nome", "opcional"));
  if (!v) return menuCla(p, voltar);
  const digitado = String(v[1] ?? "").trim();
  const alvo = digitado ? acharJogador(digitado) : livres[Number(v[0])] ? { id: (livres[Number(v[0])] as Player).id, nome: (livres[Number(v[0])] as Player).name } : undefined;
  if (!alvo) {
    erro(p, "Não encontrei esse jogador.");
    return menuCla(p, voltar);
  }
  const r = cla.convidar(kv, claId, p.id, alvo, agora());
  if (!r.ok) erro(p, r.motivo);
  else {
    ok(p, `Convite enviado para ${alvo.nome}. Vale por 24 horas.`);
    online(alvo.id)?.sendMessage(`§6[Clãs] §f${p.name}§7 convidou você para um clã. Abra §f/bedhost:menu §7> Clã.`);
  }
  await menuCla(p, voltar);
}

async function pedidos(p: Player, claId: string, voltar: Voltar): Promise<void> {
  const c = cla.obter(kv, claId);
  if (!c) return menuCla(p, voltar);
  const botoes: Botao[] = c.solicitacoes.map((s) => ({
    texto: `${s.nome}\n§8pediu em ${formatarData(s.t)}`,
    ao: async () => {
      const aceitar = await confirmar(p, "Pedido de entrada", `Aceitar §f${s.nome}§r no clã?`, "§aAceitar", "§cRecusar");
      const r = cla.responderSolicitacao(kv, claId, p.id, s.id, aceitar, agora());
      if (!r.ok) erro(p, r.motivo);
      else {
        ok(p, aceitar ? `${s.nome} entrou no clã.` : "Pedido recusado.");
        online(s.id)?.sendMessage(aceitar ? `§a[Clãs] Seu pedido foi aceito! Você entrou no clã ${c.nome}.` : `§c[Clãs] O clã ${c.nome} recusou seu pedido.`);
      }
      await pedidos(p, claId, voltar);
    },
  }));
  await menu(p, "Pedidos de entrada", botoes.length ? "§7Escolha um pedido." : "§7Nenhum pedido.", botoes, () => menuCla(p, voltar));
}

async function banco(p: Player, claId: string, voltar: Voltar): Promise<void> {
  const c = cla.obter(kv, claId);
  if (!c) return menuCla(p, voltar);
  const papel = cla.papelDe(c, p.id);
  const botoes: Botao[] = [
    {
      texto: "Depositar Zaps",
      icone: "mais",
      ao: async () => {
        const v = await modal(p, novoModal("Depositar").textField(`Quantidade (você tem ${fmt(zap.saldo(kv, p.id))})`, "Ex.: 100"));
        if (!v) return banco(p, claId, voltar);
        const q = num(v[0]);
        const d = zap.debitar(kv, p.id, q, agora(), `Depósito no clã ${c.tag}`, "outro");
        if (!d.ok) erro(p, d.motivo);
        else {
          const r = cla.depositar(kv, claId, p.id, q, agora());
          if (!r.ok) {
            zap.creditar(kv, p.id, q, agora(), "Estorno de depósito", "outro");
            erro(p, r.motivo);
          } else ok(p, `Você depositou ${fmt(q)}.`);
        }
        await banco(p, claId, voltar);
      },
    },
  ];
  if (papel === "vice" || papel === "lider") {
    botoes.push({
      texto: "Sacar Zaps",
      icone: "mais",
      ao: async () => {
        const v = await modal(p, novoModal("Sacar").textField(`Quantidade (banco: ${fmt(c.banco)})`, "Ex.: 100"));
        if (!v) return banco(p, claId, voltar);
        const q = num(v[0]);
        const r = cla.sacar(kv, claId, p.id, q, agora());
        if (!r.ok) erro(p, r.motivo);
        else {
          zap.creditar(kv, p.id, q, agora(), `Saque do clã ${c.tag}`, "outro");
          ok(p, `Você sacou ${fmt(q)}.`);
        }
        await banco(p, claId, voltar);
      },
    });
  }
  await menu(p, "Banco do clã", `§7Saldo do banco: §e${fmt(c.banco)}\n§8Cada depósito rende XP ao clã. Só vice-líder e líder sacam.`, botoes, () => menuCla(p, voltar));
}

async function historico(p: Player, claId: string, voltar: Voltar): Promise<void> {
  const c = cla.obter(kv, claId);
  const corpo = c?.historico.length ? [...c.historico].reverse().slice(0, 15).map((e) => `§8${formatarData(e.t)} §7${e.texto}`).join("\n") : "§7Nada registrado ainda.";
  await mensagem(p, "Histórico do clã", corpo, () => menuCla(p, voltar));
}

async function sair(p: Player, claId: string, voltar: Voltar): Promise<void> {
  const c = cla.obter(kv, claId);
  if (!c) return menuCla(p, voltar);
  if (!(await confirmar(p, "Sair do clã", `Sair do clã ${etiqueta(c)}?`, "§cSair"))) return menuCla(p, voltar);
  const r = cla.sair(kv, p.id, agora());
  if (!r.ok) {
    erro(p, r.motivo);
    return menuCla(p, voltar);
  }
  ok(p, "Você saiu do clã.");
  const depois = cla.obter(kv, claId);
  if (depois) avisarMembros(depois, `${p.name} saiu do clã.`);
  await voltar();
}

async function gerenciar(p: Player, claId: string, voltar: Voltar): Promise<void> {
  const c = cla.obter(kv, claId);
  if (!c) return menuCla(p, voltar);
  await menu(
    p,
    "Gerenciar clã",
    "§7Só o líder vê esta tela.",
    [
      { texto: "Editar nome, tag, cor e descrição", icone: "config", ao: () => editar(p, c, voltar) },
      { texto: "Aliados e rivais", icone: "equipe", ao: () => relacoes(p, c, voltar) },
      { texto: "Passar a liderança", icone: "chave", ao: () => passarLideranca(p, c, voltar) },
      { texto: "§cDissolver clã", icone: "banir", ao: () => dissolver(p, c, voltar) },
    ],
    () => menuCla(p, voltar),
  );
}

async function editar(p: Player, c: cla.Cla, voltar: Voltar): Promise<void> {
  const v = await modal(
    p,
    novoModal("Editar clã")
      .textField("Nome", "Nome", { defaultValue: c.nome })
      .textField("Tag", "TAG", { defaultValue: c.tag })
      .dropdown("Cor", CORES.map((x) => x.nome), { defaultValueIndex: Math.max(0, CORES.findIndex((x) => x.cod === c.cor)) })
      .textField("Descrição", "", { defaultValue: c.descricao }),
  );
  if (!v) return gerenciar(p, c.id, voltar);
  const r = cla.editar(kv, c.id, p.id, { nome: String(v[0] ?? ""), tag: String(v[1] ?? ""), cor: CORES[Number(v[2])]?.cod ?? c.cor, descricao: String(v[3] ?? "") }, agora());
  if (!r.ok) erro(p, r.motivo);
  else ok(p, "Clã atualizado.");
  await gerenciar(p, c.id, voltar);
}

async function relacoes(p: Player, c: cla.Cla, voltar: Voltar): Promise<void> {
  const outros = cla.listar(kv).filter((x) => x.id !== c.id);
  if (!outros.length) {
    erro(p, "Não há outros clãs.");
    return gerenciar(p, c.id, voltar);
  }
  const v = await modal(p, novoModal("Aliados e rivais").dropdown("Clã", outros.map((x) => `${x.tag} - ${x.nome}`), { defaultValueIndex: 0 }).dropdown("Relação", ["Aliado", "Rival", "Nenhuma"], { defaultValueIndex: 0 }));
  if (!v) return gerenciar(p, c.id, voltar);
  const alvo = outros[Number(v[0])];
  if (!alvo) return gerenciar(p, c.id, voltar);
  const r = cla.relacionar(kv, c.id, p.id, alvo.id, (["aliado", "rival", "nenhum"] as const)[Number(v[1])] ?? "nenhum", agora());
  if (!r.ok) erro(p, r.motivo);
  else ok(p, "Relação atualizada.");
  await gerenciar(p, c.id, voltar);
}

async function passarLideranca(p: Player, c: cla.Cla, voltar: Voltar): Promise<void> {
  const outros = c.membros.filter((m) => m.id !== p.id);
  if (!outros.length) {
    erro(p, "Não há outros membros.");
    return gerenciar(p, c.id, voltar);
  }
  const v = await modal(p, novoModal("Passar a liderança").dropdown("Novo líder", outros.map((m) => m.nome), { defaultValueIndex: 0 }));
  if (!v) return gerenciar(p, c.id, voltar);
  const alvo = outros[Number(v[0])];
  if (!alvo || !(await confirmar(p, "Passar a liderança", `Passar a liderança para §f${alvo.nome}§r? Você vira vice-líder.`, "§aPassar"))) return gerenciar(p, c.id, voltar);
  const r = cla.transferirLideranca(kv, c.id, p.id, alvo.id, agora());
  if (!r.ok) erro(p, r.motivo);
  else ok(p, `${alvo.nome} é o novo líder.`);
  await menuCla(p, voltar);
}

async function dissolver(p: Player, c: cla.Cla, voltar: Voltar): Promise<void> {
  if (!(await confirmar(p, "Dissolver clã", `Dissolver o clã §f${c.nome}§r? O banco (${fmt(c.banco)}) vai para você. Isso não pode ser desfeito.`, "§cDissolver"))) return gerenciar(p, c.id, voltar);
  const r = cla.dissolver(kv, c.id, p.id);
  if (!r.ok) {
    erro(p, r.motivo);
    return gerenciar(p, c.id, voltar);
  }
  if (r.valor.banco > 0) zap.creditar(kv, p.id, r.valor.banco, agora(), `Banco do clã ${c.tag}`, "outro");
  world.sendMessage(`§6[Clãs] §7O clã ${etiqueta(c)}§7 foi dissolvido.`);
  await voltar();
}

/** Parte da equipe: ver todos e dissolver um clã. */
export async function menuClasAdmin(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "clas.gerenciar")) return;
  const todos = cla.listar(kv);
  await listaPaginada(
    p,
    "Clãs (equipe)",
    `§7${todos.length} clã(s)`,
    todos,
    (c) => `${etiqueta(c)}\n§8${c.membros.length} membro(s) · banco ${c.banco}`,
    async (c) => {
      if (!exigir(p, "clas.gerenciar")) return;
      if (!(await confirmar(p, "Dissolver clã", `Dissolver o clã §f${c.nome}§r pela equipe? O banco (${fmt(c.banco)}) vai para o líder.`, "§cDissolver"))) return menuClasAdmin(p, voltar);
      const r = cla.excluirPelaEquipe(kv, c.id);
      if (!r.ok) erro(p, r.motivo);
      else {
        if (r.valor.lider && r.valor.banco > 0) zap.creditar(kv, r.valor.lider, r.valor.banco, agora(), `Banco do clã ${c.tag}`, "outro");
        auditar(p, "clas.gerenciar", c.nome, "dissolveu o clã", true);
        ok(p, "Clã dissolvido.");
      }
      await menuClasAdmin(p, voltar);
    },
    voltar,
  );
}
