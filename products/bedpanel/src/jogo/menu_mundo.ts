import { WeatherType, world, type Player } from "@minecraft/server";
import * as warps from "../nucleo/warps.ts";
import { ROTULO_DIMENSAO, IDS_DIMENSAO, dimensaoDeId, type Warp } from "../nucleo/warps.ts";
import { auditar, exigir, kv, pode } from "./contexto.ts";
import { abrirPrincipal } from "./menu_principal.ts";
import { menuDesempenho, menuProtecao } from "./menu_sistemas.ts";
import { confirmar, erro, menu, modal, novoModal, ok, type Botao } from "./ui.ts";

export async function menuMundo(p: Player): Promise<void> {
  const botoes: Botao[] = [];
  if (pode(p, "mundo.hora")) botoes.push({ texto: "Hora do dia", icone: "hora", ao: () => menuHora(p) });
  if (pode(p, "mundo.clima")) botoes.push({ texto: "Clima", icone: "clima", ao: () => menuClima(p) });
  if (pode(p, "mundo.spawn")) botoes.push({ texto: "Definir spawn aqui", icone: "spawn", ao: () => definirSpawn(p) });
  if (pode(p, "mundo.warps.usar") || pode(p, "mundo.warps.gerenciar")) botoes.push({ texto: "Warps", icone: "teleporte", ao: () => menuWarps(p) });
  if (pode(p, "protecao.gerenciar")) botoes.push({ texto: "Proteção do mundo", icone: "chave", ao: () => menuProtecao(p, () => menuMundo(p)) });
  if (pode(p, "otimizador.ver")) botoes.push({ texto: "Desempenho", icone: "diagnostico", ao: () => menuDesempenho(p, () => menuMundo(p)) });
  await menu(p, "Mundo", "§7Hora, clima, spawn, proteção e desempenho.", botoes, () => abrirPrincipal(p), "hub", "mundo");
}

const HORAS = [
  { rotulo: "Amanhecer", tick: 23000 },
  { rotulo: "Dia", tick: 1000 },
  { rotulo: "Meio-dia", tick: 6000 },
  { rotulo: "Entardecer", tick: 12000 },
  { rotulo: "Noite", tick: 13000 },
  { rotulo: "Meia-noite", tick: 18000 },
] as const;

async function menuHora(p: Player): Promise<void> {
  await menu(
    p,
    "Hora do dia",
    "§7Muda a hora do mundo inteiro.",
    HORAS.map((h) => ({
      texto: h.rotulo,
      ao: async () => {
        if (!exigir(p, "mundo.hora")) return;
        world.setTimeOfDay(h.tick);
        auditar(p, "mundo.hora", undefined, h.rotulo, true);
        ok(p, `Hora mudada para ${h.rotulo.toLowerCase()}.`);
        await menuHora(p);
      },
    })),
    () => menuMundo(p),
  );
}

const CLIMAS = [
  { rotulo: "Limpo §8(1 dia)", nome: "limpo", tipo: WeatherType.Clear, ticks: 24000 },
  { rotulo: "Chuva §8(5 min)", nome: "chuva", tipo: WeatherType.Rain, ticks: 6000 },
  { rotulo: "Tempestade §8(5 min)", nome: "tempestade", tipo: WeatherType.Thunder, ticks: 6000 },
] as const;

async function menuClima(p: Player): Promise<void> {
  await menu(
    p,
    "Clima",
    "§7Vale para a dimensão em que você está.",
    CLIMAS.map((c) => ({
      texto: c.rotulo,
      ao: async () => {
        if (!exigir(p, "mundo.clima")) return;
        p.dimension.setWeather(c.tipo, c.ticks);
        auditar(p, "mundo.clima", undefined, c.nome, true);
        ok(p, `Clima: ${c.nome}.`);
        await menuClima(p);
      },
    })),
    () => menuMundo(p),
  );
}

async function definirSpawn(p: Player): Promise<void> {
  if (!exigir(p, "mundo.spawn")) return;
  if (dimensaoDeId(p.dimension.id) !== "overworld") return erro(p, "O spawn do mundo só pode ser definido no mundo comum (Overworld).");
  const l = p.location;
  const pos = { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) };
  if (!(await confirmar(p, "Definir spawn", `Definir o spawn do mundo em §f${pos.x}, ${pos.y}, ${pos.z}§r?`))) return;
  if (!exigir(p, "mundo.spawn")) return;
  try {
    world.setDefaultSpawnLocation(pos);
  } catch (e) {
    return erro(p, `Não deu para definir o spawn aqui: ${e}`);
  }
  auditar(p, "mundo.spawn", undefined, `${pos.x}, ${pos.y}, ${pos.z}`, true);
  ok(p, "Spawn definido.");
}

async function menuWarps(p: Player): Promise<void> {
  const lista = warps.listar(kv);
  const botoes: Botao[] = [];
  if (pode(p, "mundo.warps.gerenciar")) botoes.push({ texto: "§bCriar warp aqui", icone: "mais", ao: () => criarWarp(p) });
  for (const w of lista.slice(0, 40)) botoes.push({ texto: `${w.nome}\n§8${ROTULO_DIMENSAO[w.dim]} · ${Math.floor(w.x)}, ${Math.floor(w.y)}, ${Math.floor(w.z)}`, ao: () => detalheWarp(p, w) });
  await menu(p, "Warps", lista.length ? `§7${lista.length} warp(s)` : "§7Nenhuma warp criada ainda.", botoes, () => menuMundo(p));
}

async function criarWarp(p: Player): Promise<void> {
  if (!exigir(p, "mundo.warps.gerenciar")) return;
  const dim = dimensaoDeId(p.dimension.id);
  if (!dim) {
    erro(p, "Esta dimensão não é suportada para warps.");
    return menuWarps(p);
  }
  const v = await modal(p, novoModal("Criar warp").textField("Nome da warp", "Ex.: Loja"));
  if (!v) return menuWarps(p);
  if (!exigir(p, "mundo.warps.gerenciar")) return;
  const l = p.location;
  const r = warps.criar(kv, String(v[0] ?? ""), l.x, l.y, l.z, dim);
  if (!r.ok) {
    erro(p, r.erro);
    return menuWarps(p);
  }
  auditar(p, "mundo.warps.gerenciar", String(v[0]), "criada", true);
  ok(p, "Warp criada na sua posição.");
  await menuWarps(p);
}

async function detalheWarp(p: Player, w: Warp): Promise<void> {
  const botoes: Botao[] = [];
  if (pode(p, "mundo.warps.usar")) {
    botoes.push({
      texto: "Teleportar",
      icone: "teleporte",
      ao: () => {
        if (!exigir(p, "mundo.warps.usar")) return;
        p.teleport({ x: w.x, y: w.y, z: w.z }, { dimension: world.getDimension(IDS_DIMENSAO[w.dim]) });
        ok(p, `Teleportado para ${w.nome}.`);
      },
    });
  }
  if (pode(p, "mundo.warps.gerenciar")) {
    botoes.push({
      texto: "§cApagar",
      icone: "banir",
      ao: async () => {
        if (!exigir(p, "mundo.warps.gerenciar")) return;
        if (!(await confirmar(p, "Apagar warp", `Apagar a warp §f${w.nome}§r?`, "§cApagar"))) return detalheWarp(p, w);
        if (warps.remover(kv, w.nome)) {
          auditar(p, "mundo.warps.gerenciar", w.nome, "apagada", true);
          ok(p, "Warp apagada.");
        }
        await menuWarps(p);
      },
    });
  }
  await menu(p, w.nome, `§7${ROTULO_DIMENSAO[w.dim]}\n§7Posição: §f${Math.floor(w.x)}, ${Math.floor(w.y)}, ${Math.floor(w.z)}`, botoes, () => menuWarps(p));
}
