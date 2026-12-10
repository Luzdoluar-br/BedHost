import { type Player } from "@minecraft/server";
import { GLYPHS, PLACAS, ROTULO_GLYPH, SIMBOLOS } from "../nucleo/glyphs.ts";
import { CORES, ID_PADRAO, MAX_RANKS, atribuir, contagens, criar, duplicar, editar, etiqueta, excluir, listar, mover, nomeNaPlaca, obter, type Rank } from "../nucleo/ranks.ts";
import { auditar, config, exigir, kv, nivelDe } from "./contexto.ts";
import { abrirPrincipal } from "./menu_principal.ts";
import { rankEfetivoDe, rankEfetivoPorId, reaplicarTodos } from "./ranks_jogo.ts";
import { confirmar, erro, menu, modal, novoModal, ok, type Botao } from "./ui.ts";

const glyphsLigados = (): boolean => config().glyphs;
const linhaRank = (r: Rank): string => `${etiqueta(r, glyphsLigados())} §${r.cor}${r.nome}`.trim();
const previa = (r: { cor: string; glyph: number | null; placa?: number | null; prefixo: string }): string => nomeNaPlaca({ id: "x", nome: "x", placa: null, ...r }, "SeuNome", glyphsLigados());

export async function menuRanks(p: Player): Promise<void> {
  if (!exigir(p, "ranks.gerenciar")) return;
  const conta = contagens(kv);
  const lista = listar(kv);
  const botoes: Botao[] = lista.map((r) => ({ texto: `${linhaRank(r)} §8(${r.id === ID_PADRAO ? "todos os outros" : (conta[r.id] ?? 0)})`, icone: "equipe", ao: () => menuRank(p, r.id) }));
  if (lista.length < MAX_RANKS) botoes.push({ texto: "§aCriar rank", icone: "mais", ao: () => formulario(p) });
  await menu(p, "Ranks", "§7Do mais alto ao mais baixo. Ranks são o visual e os benefícios; as permissões do painel seguem o cargo da equipe.", botoes, () => abrirPrincipal(p));
}

async function menuRank(p: Player, id: string): Promise<void> {
  if (!exigir(p, "ranks.gerenciar")) return;
  const r = obter(kv, id);
  if (!r) return menuRanks(p);
  const lista = listar(kv);
  const pos = lista.findIndex((x) => x.id === id);
  const corpo = [`§7Assim aparece: ${previa(r)}`, `§7Posição: §f${pos + 1} §7de §f${lista.length}`, `§7Jogadores: §f${r.id === ID_PADRAO ? "todos que não têm outro rank" : (contagens(kv)[id] ?? 0)}`].join("\n");
  const botoes: Botao[] = [{ texto: "Editar", icone: "config", ao: () => formulario(p, r) }];
  if (id !== ID_PADRAO) {
    botoes.push({ texto: "Subir na hierarquia", icone: "mais", ao: () => reordenar(p, id, -1) });
    botoes.push({ texto: "Descer na hierarquia", icone: "voltar", ao: () => reordenar(p, id, 1) });
  }
  botoes.push({ texto: "Duplicar", icone: "modulos", ao: () => duplicarRank(p, id) });
  if (id !== ID_PADRAO) botoes.push({ texto: "§cApagar", icone: "banir", ao: () => apagar(p, r) });
  await menu(p, r.nome, corpo, botoes, () => menuRanks(p));
}

/** Posição no dropdown (0 = nenhum) do glyph guardado no rank. */
const posicaoNa = (lista: readonly (typeof GLYPHS)[number][], indice: number | null | undefined): number => {
  if (typeof indice !== "number") return 0;
  const i = lista.indexOf(GLYPHS[indice] as (typeof GLYPHS)[number]);
  return i < 0 ? 0 : i + 1;
};
/** Índice em GLYPHS do item escolhido no dropdown (posição 0 = nenhum). */
const indiceEscolhido = (lista: readonly (typeof GLYPHS)[number][], escolha: unknown): number | null => {
  const n = Number(escolha);
  return n > 0 && lista[n - 1] !== undefined ? GLYPHS.indexOf(lista[n - 1] as (typeof GLYPHS)[number]) : null;
};

async function formulario(p: Player, atual?: Rank): Promise<void> {
  if (!exigir(p, "ranks.gerenciar")) return;
  const v = await modal(
    p,
    novoModal(atual ? `Editar ${atual.nome}` : "Criar rank")
      .textField("Nome do rank", "Ex.: VIP", { defaultValue: atual?.nome ?? "" })
      .dropdown("Cor", CORES.map((c) => c.nome), { defaultValueIndex: Math.max(0, CORES.findIndex((c) => c.codigo === (atual?.cor ?? "f"))) })
      .dropdown("Símbolo (desenho ao lado do nome)", ["Nenhum", ...SIMBOLOS.map((g) => ROTULO_GLYPH[g])], { defaultValueIndex: posicaoNa(SIMBOLOS, atual?.glyph) })
      .dropdown("Placa do cargo (palavra em pixel art)", ["Nenhuma (usa o nome em texto)", ...PLACAS.map((g) => ROTULO_GLYPH[g])], { defaultValueIndex: posicaoNa(PLACAS, atual?.placa) })
      .textField("Prefixo (opcional)", "Ex.: [VIP]", { defaultValue: atual?.prefixo ?? "" }),
  );
  if (!v) return atual ? menuRank(p, atual.id) : menuRanks(p);
  const cor = CORES[Number(v[1])]?.codigo ?? "f";
  const dados = { nome: String(v[0] ?? ""), cor, glyph: indiceEscolhido(SIMBOLOS, v[2]), placa: indiceEscolhido(PLACAS, v[3]), prefixo: String(v[4] ?? "") };
  // pré-visualização antes de aplicar
  const quer = await confirmar(p, "Pré-visualização", `§7Assim vai aparecer:\n\n${previa(dados)}\n\n§7Aplicar?`, "§aAplicar", "§7Voltar e ajustar");
  if (!quer) return formulario(p, atual ? { ...atual, ...dados } : { id: "novo", ...dados });
  if (!exigir(p, "ranks.gerenciar")) return;
  const r = atual ? editar(kv, atual.id, dados) : criar(kv, dados);
  if (!r.ok) {
    erro(p, r.motivo);
    return formulario(p, atual ? { ...atual, ...dados } : { id: "novo", ...dados });
  }
  auditar(p, "ranks.gerenciar", r.valor.nome, atual ? "editou" : "criou", true);
  ok(p, `Rank ${r.valor.nome} ${atual ? "atualizado" : "criado"}.`);
  reaplicarTodos();
  await menuRank(p, r.valor.id);
}

async function reordenar(p: Player, id: string, passo: -1 | 1): Promise<void> {
  if (!exigir(p, "ranks.gerenciar")) return;
  const r = mover(kv, id, passo);
  if (!r.ok) erro(p, r.motivo);
  else auditar(p, "ranks.gerenciar", obter(kv, id)?.nome, passo < 0 ? "subiu" : "desceu");
  await menuRank(p, id);
}

async function duplicarRank(p: Player, id: string): Promise<void> {
  if (!exigir(p, "ranks.gerenciar")) return;
  const r = duplicar(kv, id);
  if (!r.ok) {
    erro(p, r.motivo);
    return menuRank(p, id);
  }
  auditar(p, "ranks.gerenciar", r.valor.nome, "duplicou");
  ok(p, `Criei ${r.valor.nome}.`);
  await menuRank(p, r.valor.id);
}

async function apagar(p: Player, r: Rank): Promise<void> {
  if (!exigir(p, "ranks.gerenciar")) return;
  const n = contagens(kv)[r.id] ?? 0;
  if (!(await confirmar(p, "Apagar rank", `Apagar o rank §f${r.nome}§r?${n ? `\n§e${n} jogador(es) voltam ao rank padrão.` : ""}`, "§cApagar", "§7Cancelar"))) return menuRank(p, r.id);
  const res = excluir(kv, r.id);
  if (!res.ok) {
    erro(p, res.motivo);
    return menuRank(p, r.id);
  }
  auditar(p, "ranks.gerenciar", r.nome, "apagou", true);
  ok(p, `Rank ${r.nome} apagado.`);
  reaplicarTodos();
  await menuRanks(p);
}

/** Escolher o rank de um jogador (chamado do perfil). Só ranks do mesmo nível do seu ou abaixo, a não ser que você seja Dono. */
export async function escolherRank(p: Player, alvoId: string, alvoNome: string, voltar: () => void | Promise<void>): Promise<void> {
  if (!exigir(p, "ranks.atribuir")) return;
  const lista = listar(kv);
  const meuIdx = lista.findIndex((r) => r.id === rankEfetivoDe(p).id);
  const dono = nivelDe(p) >= 4;
  const atualIdx = lista.findIndex((r) => r.id === rankEfetivoPorId(alvoId).id);
  if (!dono && alvoId !== p.id && atualIdx < meuIdx) {
    erro(p, "Esse jogador tem um rank acima do seu.");
    return voltar();
  }
  const opcoes = lista.filter((_, i) => dono || i >= meuIdx);
  const v = await modal(
    p,
    novoModal(`Rank de ${alvoNome}`).dropdown("Novo rank", opcoes.map((r) => r.nome), { defaultValueIndex: Math.max(0, opcoes.findIndex((r) => r.id === lista[atualIdx]?.id)) }),
  );
  if (!v) return voltar();
  const novo = opcoes[Number(v[0])];
  if (!novo || !exigir(p, "ranks.atribuir")) return voltar();
  const r = atribuir(kv, alvoId, novo.id);
  if (!r.ok) erro(p, r.motivo);
  else {
    auditar(p, "ranks.atribuir", alvoNome, novo.nome, true);
    ok(p, `${alvoNome} agora é ${novo.nome}.`);
    reaplicarTodos();
  }
  await voltar();
}
