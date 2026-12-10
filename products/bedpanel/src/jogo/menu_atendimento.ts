/** Atendimento: tickets de suporte e sugestões da comunidade. */
import { world, type Player } from "@minecraft/server";
import * as at from "../nucleo/atendimento.ts";
import { formatarData } from "../nucleo/texto.ts";
import { agora, auditar, exigir, kv, pode } from "./contexto.ts";
import { confirmar, erro, menu, modal, novoModal, ok, type Botao } from "./ui.ts";
import { listaPaginada } from "./util.ts";

type Voltar = () => void | Promise<void>;
const ROT_ESTADO: Record<at.EstadoTicket, string> = { aberto: "§eaberto", respondido: "§arespondido", fechado: "§8fechado" };

const avisarEquipe = (texto: string): void => {
  for (const j of world.getAllPlayers()) if (pode(j, "tickets.atender")) j.sendMessage(texto);
};

// ------------------------------------------------------------------ tickets
export async function menuTickets(p: Player, voltar: Voltar): Promise<void> {
  const equipe = pode(p, "tickets.atender");
  const meus = at.listarTickets(kv).filter((t) => t.aid === p.id).reverse();
  const botoes: Botao[] = [{ texto: "§bAbrir um ticket", icone: "mais", ao: () => abrirTicket(p, voltar) }];
  if (meus.length) botoes.push({ texto: `Meus tickets §8(${meus.length})`, icone: "historico", ao: () => listaTickets(p, meus, "Meus tickets", () => menuTickets(p, voltar), voltar) });
  if (equipe) {
    const abertos = at.listarTickets(kv).filter((t) => t.estado !== "fechado").reverse();
    botoes.push({ texto: `Atender tickets${abertos.length ? ` §e(${abertos.length})` : ""}`, icone: "aviso", ao: () => listaTickets(p, abertos, "Tickets abertos", () => menuTickets(p, voltar), voltar) });
  }
  await menu(p, "Suporte", "§7Precisa de ajuda da equipe? Abra um ticket e acompanhe a resposta aqui.", botoes, voltar);
}

async function abrirTicket(p: Player, voltar: Voltar): Promise<void> {
  const v = await modal(p, novoModal("Novo ticket").textField("Assunto", "Ex.: Perdi meus itens").textField("Conte o que aconteceu", "Explique com detalhes"));
  if (!v) return menuTickets(p, voltar);
  const r = at.abrirTicket(kv, { id: p.id, nome: p.name }, String(v[0] ?? ""), String(v[1] ?? ""), agora());
  if (!r.ok) erro(p, r.motivo);
  else {
    ok(p, `Ticket #${r.valor.n} aberto. A equipe vai responder por aqui.`);
    avisarEquipe(`§e[Suporte] §f${p.name}§7 abriu o ticket #${r.valor.n}: ${r.valor.assunto}`);
  }
  await menuTickets(p, voltar);
}

async function listaTickets(p: Player, lista: at.Ticket[], titulo: string, aqui: Voltar, voltar: Voltar): Promise<void> {
  await listaPaginada(p, titulo, lista.length ? "§7Toque em um ticket para abrir." : "§7Nada por aqui.", lista, (t) => `#${t.n} ${t.assunto}\n§8${t.autor} · ${ROT_ESTADO[t.estado]}`, (t) => verTicket(p, t.n, aqui, voltar), aqui);
}

async function verTicket(p: Player, n: number, aqui: Voltar, voltar: Voltar): Promise<void> {
  const t = at.obterTicket(kv, n);
  if (!t) return aqui();
  const equipe = pode(p, "tickets.atender");
  if (t.aid !== p.id && !equipe) return aqui();
  const conversa = t.msgs.map((m) => `§8${formatarData(m.t)} ${m.staff ? "§b[equipe] " : "§f"}${m.por}§7: ${m.texto}`).join("\n");
  const botoes: Botao[] = [];
  if (t.estado !== "fechado") {
    botoes.push({
      texto: "Responder",
      icone: "mais",
      ao: async () => {
        const v = await modal(p, novoModal(`Responder #${t.n}`).textField("Mensagem", "Escreva aqui"));
        if (!v) return verTicket(p, n, aqui, voltar);
        const staffAgora = equipe && t.aid !== p.id;
        if (staffAgora && !exigir(p, "tickets.atender")) return;
        const r = at.responderTicket(kv, n, { nome: p.name, staff: staffAgora }, String(v[0] ?? ""), agora());
        if (!r.ok) erro(p, r.motivo);
        else {
          ok(p, "Resposta enviada.");
          if (staffAgora) {
            world.getAllPlayers().find((j) => j.id === t.aid)?.sendMessage(`§b[Suporte] §fA equipe respondeu o ticket #${t.n}. Veja em §b/bedhost:menu§f > Suporte.`);
            auditar(p, "tickets.atender", `#${t.n}`, "respondeu");
          } else avisarEquipe(`§e[Suporte] §f${p.name}§7 respondeu o ticket #${t.n}.`);
        }
        await verTicket(p, n, aqui, voltar);
      },
    });
    botoes.push({
      texto: "§cFechar ticket",
      icone: "banir",
      ao: async () => {
        if (t.aid !== p.id && !exigir(p, "tickets.atender")) return;
        if (!(await confirmar(p, "Fechar ticket", `Fechar o ticket #${t.n}?`, "§cFechar"))) return verTicket(p, n, aqui, voltar);
        const r = at.fecharTicket(kv, n);
        if (!r.ok) erro(p, r.motivo);
        else {
          ok(p, "Ticket fechado.");
          if (t.aid !== p.id) auditar(p, "tickets.atender", `#${t.n}`, "fechou");
        }
        await aqui();
      },
    });
  }
  await menu(p, `Ticket #${t.n}`, `§f${t.assunto}\n§7Aberto por §f${t.autor} §8· ${ROT_ESTADO[t.estado]}\n\n${conversa}`, botoes, aqui);
}

// ------------------------------------------------------------------ sugestões
export async function menuSugestoes(p: Player, voltar: Voltar): Promise<void> {
  const lista = at.listarSugestoes(kv).slice().reverse();
  const extras: Botao[] = [{ texto: "§bEnviar uma sugestão", icone: "mais", ao: () => novaSugestao(p, voltar) }];
  await listaPaginada(
    p,
    "Sugestões",
    lista.length ? "§7Vote nas ideias da comunidade." : "§7Ninguém sugeriu nada ainda. Seja o primeiro!",
    lista,
    (s) => `${s.texto.slice(0, 40)}${s.texto.length > 40 ? "…" : ""}\n§8${at.ROTULO_SUGESTAO[s.estado]} · placar ${at.placar(s) >= 0 ? "+" : ""}${at.placar(s)}`,
    (s) => verSugestao(p, s.n, voltar),
    voltar,
    extras,
  );
}

async function novaSugestao(p: Player, voltar: Voltar): Promise<void> {
  const v = await modal(p, novoModal("Nova sugestão").textField("Sua ideia", "Ex.: Adicionar um mercado no spawn"));
  if (!v) return menuSugestoes(p, voltar);
  const r = at.criarSugestao(kv, { id: p.id, nome: p.name }, String(v[0] ?? ""), agora());
  if (!r.ok) erro(p, r.motivo);
  else {
    ok(p, "Sugestão enviada. Obrigado!");
    for (const j of world.getAllPlayers()) if (pode(j, "sugestoes.gerenciar")) j.sendMessage(`§d[Sugestões] §f${p.name}§7 sugeriu: ${r.valor.texto}`);
  }
  await menuSugestoes(p, voltar);
}

async function verSugestao(p: Player, n: number, voltar: Voltar): Promise<void> {
  const s = at.listarSugestoes(kv).find((x) => x.n === n);
  if (!s) return menuSugestoes(p, voltar);
  const a = Object.values(s.votos).filter((x) => x === 1).length;
  const c = Object.values(s.votos).filter((x) => x === -1).length;
  const meu = s.votos[p.id];
  const botoes: Botao[] = [];
  if (s.estado === "nova" || s.estado === "analisando") {
    for (const [rotulo, voto] of [["§aVotar a favor", 1], ["§cVotar contra", -1]] as const) {
      if (meu === voto) continue;
      botoes.push({
        texto: rotulo,
        ao: async () => {
          const r = at.votarSugestao(kv, n, p.id, voto);
          if (!r.ok) erro(p, r.motivo);
          else ok(p, "Voto registrado.");
          await verSugestao(p, n, voltar);
        },
      });
    }
  }
  if (pode(p, "sugestoes.gerenciar")) {
    for (const est of ["analisando", "aceita", "recusada"] as const) {
      if (s.estado === est) continue;
      botoes.push({
        texto: `Marcar como: ${at.ROTULO_SUGESTAO[est]}`,
        icone: "config",
        ao: async () => {
          if (!exigir(p, "sugestoes.gerenciar")) return;
          const r = at.mudarEstadoSugestao(kv, n, est);
          if (!r.ok) erro(p, r.motivo);
          else {
            auditar(p, "sugestoes.gerenciar", `#${n}`, `marcou como ${est}`, true);
            world.getAllPlayers().find((j) => j.id === s.aid)?.sendMessage(`§d[Sugestões] §fSua sugestão foi marcada como §e${at.ROTULO_SUGESTAO[est]}§f.`);
          }
          await verSugestao(p, n, voltar);
        },
      });
    }
  }
  await menu(p, `Sugestão #${s.n}`, `§f${s.texto}\n§7Por §f${s.autor} §8· ${formatarData(s.t)}\n§7Estado: §f${at.ROTULO_SUGESTAO[s.estado]}\n§aA favor: ${a} §8· §cContra: ${c}${meu ? `\n§8Seu voto: ${meu === 1 ? "a favor" : "contra"}` : ""}`, botoes, () => menuSugestoes(p, voltar));
}
