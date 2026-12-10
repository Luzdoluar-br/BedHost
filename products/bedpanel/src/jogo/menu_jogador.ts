/** Menu do jogador (/bedhost:menu): tudo o que qualquer pessoa pode fazer, sem precisar de cargo. */
import { system, world, type Player } from "@minecraft/server";
import * as cla from "../nucleo/cla.ts";
import * as dia from "../nucleo/diario.ts";
import * as hm from "../nucleo/homes.ts";
import { dimensaoDeId, IDS_DIMENSAO, ROTULO_DIMENSAO } from "../nucleo/warps.ts";
import { rankDe } from "../nucleo/ranks.ts";
import * as zap from "../nucleo/zap.ts";
import { Limitador } from "../nucleo/comum.ts";
import { agora, kv, nivelDe, rotuloNivel } from "./contexto.ts";
import { menuCla } from "./menu_cla.ts";
import { menuEventos, menuMissoes, menuVotacoes } from "./menu_eventos.ts";
import { menuSugestoes, menuTickets } from "./menu_atendimento.ts";
import { menuDiario, menuKitsJogador } from "./menu_kits.ts";
import { menuCarteira } from "./menu_economia.ts";
import { menuLoja } from "./menu_loja.ts";
import { denunciar } from "./menu_denuncias.ts";
import { confirmar, erro, menu, modal, novoModal, ok, type Botao } from "./ui.ts";
import { espera } from "./util.ts";

type Voltar = () => void | Promise<void>;
const MAX_HOMES = 3;
const ESPERA_HOME_S = 5;
const limiteTp = new Limitador(1, ESPERA_HOME_S * 1000);

export async function abrirMenuJogador(p: Player): Promise<void> {
  const aqui = (): Promise<void> => abrirMenuJogador(p);
  const meuCla = cla.claDe(kv, p.id);
  const diario = dia.lerConfigDiario(kv);
  const pend = diario.ativo && !dia.situacao(kv, p.id, agora()).jaPegou;
  const botoes: Botao[] = [
    { texto: `Carteira\n§8${zap.formatarZap(zap.saldo(kv, p.id))}`, icone: "mais", ao: () => menuCarteira(p, aqui) },
    { texto: "Loja", icone: "mundo", ao: () => menuLoja(p, aqui) },
    { texto: "Kits", icone: "equipe", ao: () => menuKitsJogador(p, aqui, false) },
    { texto: `Recompensa diária${pend ? " §e(disponível!)" : ""}`, icone: "hora", ao: () => menuDiario(p, aqui) },
    { texto: "Missões", icone: "aviso", ao: () => menuMissoes(p, aqui) },
    { texto: meuCla ? `Clã §${meuCla.cor}[${meuCla.tag}]` : "Clãs", icone: "jogadores", ao: () => menuCla(p, aqui) },
    { texto: "Eventos", icone: "teleporte", ao: () => menuEventos(p, aqui) },
    { texto: "Votações", icone: "historico", ao: () => menuVotacoes(p, aqui) },
    { texto: "Homes", icone: "spawn", ao: () => menuHomes(p, aqui) },
    { texto: "Suporte, sugestões e denúncias", icone: "ajuda", ao: () => menuAtendimentoJogador(p, aqui) },
  ];
  const r = rankDe(kv, p.id, agora());
  await menu(p, "Menu", `§7${p.name} §8· §f${r.nome} §8· ${rotuloNivel(nivelDe(p))}`, botoes, undefined, "hub", "jogador");
}

async function menuAtendimentoJogador(p: Player, voltar: Voltar): Promise<void> {
  await menu(
    p,
    "Atendimento",
    "§7Fale com a equipe ou ajude a melhorar o servidor.",
    [
      { texto: "Abrir ticket de suporte", icone: "ajuda", ao: () => menuTickets(p, () => menuAtendimentoJogador(p, voltar)) },
      { texto: "Sugestões", icone: "mais", ao: () => menuSugestoes(p, () => menuAtendimentoJogador(p, voltar)) },
      { texto: "Denunciar um jogador", icone: "aviso", ao: () => denunciar(p) },
    ],
    voltar,
  );
}

// ------------------------------------------------------------------ homes
export async function menuHomes(p: Player, voltar: Voltar): Promise<void> {
  const lista = hm.listar(kv, p.id);
  const botoes: Botao[] = [{ texto: `§bDefinir home aqui §8(${lista.length}/${MAX_HOMES})`, icone: "mais", ao: () => definirHome(p, voltar) }];
  for (const h of lista) botoes.push({ texto: `${h.nome}\n§8${ROTULO_DIMENSAO[h.dim]} · ${Math.floor(h.x)}, ${Math.floor(h.y)}, ${Math.floor(h.z)}`, ao: () => detalheHome(p, h, voltar) });
  await menu(p, "Homes", `§7Pontos pessoais de teleporte. Até ${MAX_HOMES}. Ao teleportar você espera ${ESPERA_HOME_S} segundos sem se mover.`, botoes, voltar);
}

async function definirHome(p: Player, voltar: Voltar): Promise<void> {
  const dim = dimensaoDeId(p.dimension.id);
  if (!dim) {
    erro(p, "Não dá para definir home nesta dimensão.");
    return menuHomes(p, voltar);
  }
  const v = await modal(p, novoModal("Definir home").textField("Nome da home", "Ex.: Casa"));
  if (!v) return menuHomes(p, voltar);
  const l = p.location;
  const r = hm.definir(kv, p.id, { nome: String(v[0] ?? ""), x: Math.floor(l.x) + 0.5, y: l.y, z: Math.floor(l.z) + 0.5, dim }, MAX_HOMES);
  if (!r.ok) erro(p, r.motivo);
  else ok(p, "Home definida.");
  await menuHomes(p, voltar);
}

async function detalheHome(p: Player, h: hm.Home, voltar: Voltar): Promise<void> {
  await menu(
    p,
    h.nome,
    `§7${ROTULO_DIMENSAO[h.dim]} §8· ${Math.floor(h.x)}, ${Math.floor(h.y)}, ${Math.floor(h.z)}`,
    [
      {
        texto: "Teleportar",
        icone: "teleporte",
        ao: () => teleportarHome(p, h),
      },
      {
        texto: "§cApagar",
        icone: "banir",
        ao: async () => {
          if (!(await confirmar(p, "Apagar home", `Apagar a home §f${h.nome}§r?`, "§cApagar"))) return detalheHome(p, h, voltar);
          const r = hm.apagar(kv, p.id, h.nome);
          if (!r.ok) erro(p, r.motivo);
          else ok(p, "Home apagada.");
          await menuHomes(p, voltar);
        },
      },
    ],
    () => menuHomes(p, voltar),
  );
}

/** Teleporte com espera: se o jogador se mexer ou tomar dano, cancela. */
function teleportarHome(p: Player, h: hm.Home): void {
  const esp = limiteTp.usar(p.id, agora());
  if (esp > 0) return erro(p, `Espere ${espera(esp / 1000)} para usar de novo.`);
  const inicio = p.location;
  const vidaInicial = p.getComponent("health")?.currentValue ?? 20;
  ok(p, `Teleportando para ${h.nome} em ${ESPERA_HOME_S} segundos. Não se mova!`);
  let restante = ESPERA_HOME_S;
  const rodar = (): void => {
    if (!p.isValid) return;
    const l = p.location;
    const mexeu = Math.abs(l.x - inicio.x) > 1 || Math.abs(l.z - inicio.z) > 1 || Math.abs(l.y - inicio.y) > 2;
    const dano = (p.getComponent("health")?.currentValue ?? 20) < vidaInicial;
    if (mexeu || dano) return erro(p, "Teleporte cancelado.");
    restante--;
    if (restante > 0) return void agendar(rodar);
    p.teleport({ x: h.x, y: h.y, z: h.z }, { dimension: world.getDimension(IDS_DIMENSAO[h.dim]) });
    ok(p, `Você chegou em ${h.nome}.`);
  };
  agendar(rodar);
}

function agendar(f: () => void): void {
  system.runTimeout(f, 20);
}
