/** Loja em Zaps (kits e ranks), cupons, histórico de compras e entregas de pagamentos externos. */
import { world, type Player } from "@minecraft/server";
import { todas } from "../nucleo/jogadores.ts";
import { listar as listarKits, obter as obterKit } from "../nucleo/kits.ts";
import * as loja from "../nucleo/loja.ts";
import { atribuirCompra, listar as listarRanks, obter as obterRank } from "../nucleo/ranks.ts";
import { formatarData } from "../nucleo/texto.ts";
import * as zap from "../nucleo/zap.ts";
import { agora, auditar, exigir, kv } from "./contexto.ts";
import { reaplicarTodos } from "./ranks_jogo.ts";
import { confirmar, erro, mensagem, menu, modal, novoModal, ok, type Botao } from "./ui.ts";
import { darItens, listaPaginada, num } from "./util.ts";

type Voltar = () => void | Promise<void>;
const fmt = zap.formatarZap;
const DIA_MS = 86_400_000;

const descricaoProduto = (p: loja.Produto): string => {
  if (p.tipo === "kit") return `Kit ${obterKit(kv, p.ref)?.nome ?? "(apagado)"}`;
  return `Rank ${obterRank(kv, p.ref)?.nome ?? "(apagado)"}${p.dias > 0 ? ` por ${p.dias} dia(s)` : " (permanente)"}`;
};

/**
 * Entrega o que o produto dá. Kit precisa do jogador online (devolve false para tentar depois); rank é gravado mesmo offline.
 * `jogadorId` é o ID do jogador (não o nome).
 */
export function entregarProduto(prod: loja.Produto, jogadorId: string, onlinePlayer?: Player): boolean {
  if (prod.tipo === "kit") {
    const k = obterKit(kv, prod.ref);
    if (!k || !onlinePlayer) return false;
    return darItens(onlinePlayer, k.itens) < k.itens.length; // todos os itens inválidos = nada entregue: quem chamou devolve o dinheiro
  }
  if (!obterRank(kv, prod.ref)) return false;
  const r = atribuirCompra(kv, jogadorId, prod.ref, prod.dias, agora());
  if (r.ok) reaplicarTodos();
  return r.ok;
}

export async function menuLoja(p: Player, voltar: Voltar): Promise<void> {
  const produtos = loja.listarProdutos(kv).filter((x) => x.ativo);
  const categorias = [...new Set(produtos.map((x) => x.categoria))];
  const corpo = `§7Seu saldo: §e${fmt(zap.saldo(kv, p.id))}`;
  if (!produtos.length) return mensagem(p, "Loja", `${corpo}\n\n§7A loja ainda não tem produtos.`, voltar);
  if (categorias.length <= 1) return listaProdutos(p, produtos, "Loja", corpo, voltar);
  const botoes: Botao[] = categorias.map((c) => ({ texto: `${c}\n§8${produtos.filter((x) => x.categoria === c).length} produto(s)`, ao: () => listaProdutos(p, produtos.filter((x) => x.categoria === c), c, corpo, () => menuLoja(p, voltar)) }));
  await menu(p, "Loja", corpo, botoes, voltar);
}

async function listaProdutos(p: Player, lista: loja.Produto[], titulo: string, corpo: string, aqui: Voltar): Promise<void> {
  await listaPaginada(p, titulo, corpo, lista, (x) => `${x.nome}\n§e${fmt(x.preco)} §8· ${descricaoProduto(x)}`, (x) => comprar(p, x, aqui), aqui);
}

async function comprar(p: Player, prod: loja.Produto, aqui: Voltar): Promise<void> {
  const v = await modal(p, novoModal(prod.nome).textField(`${descricaoProduto(prod)}\nPreço: ${fmt(prod.preco)}\n\nCupom (opcional)`, "deixe vazio se não tiver"));
  if (!v) return aqui();
  const codigo = String(v[0] ?? "").trim() || undefined;
  const preco = loja.precoFinal(kv, prod, codigo, agora());
  if (!preco.ok) {
    erro(p, preco.motivo);
    return aqui();
  }
  if (!(await confirmar(p, "Confirmar compra", `Comprar §f${prod.nome}§r por §e${fmt(preco.valor.preco)}§r${preco.valor.cupom ? ` §8(cupom ${preco.valor.cupom})` : ""}?\n§7Saldo depois: ${fmt(Math.max(0, zap.saldo(kv, p.id) - preco.valor.preco))}`, "§aComprar"))) return aqui();
  // confere de novo (a produção pode ter mudado enquanto o menu estava aberto)
  const atual = loja.obterProduto(kv, prod.id);
  if (!atual || !atual.ativo) {
    erro(p, "Esse produto não está mais à venda.");
    return aqui();
  }
  const final = loja.precoFinal(kv, atual, codigo, agora());
  if (!final.ok) {
    erro(p, final.motivo);
    return aqui();
  }
  if (atual.tipo === "kit" && !obterKit(kv, atual.ref)) {
    erro(p, "O kit desse produto foi apagado. Avise a equipe.");
    return aqui();
  }
  const d = zap.debitar(kv, p.id, final.valor.preco, agora(), `Loja: ${atual.nome}`, "compra");
  if (!d.ok) {
    erro(p, d.motivo);
    return aqui();
  }
  if (!entregarProduto(atual, p.id, p)) {
    zap.creditar(kv, p.id, final.valor.preco, agora(), `Estorno: ${atual.nome}`, "compra");
    erro(p, "Não consegui entregar o produto. Seus Zaps foram devolvidos.");
    return aqui();
  }
  if (final.valor.cupom) loja.consumirCupom(kv, final.valor.cupom);
  loja.registrarCompra(kv, { t: agora(), jogador: p.name, produto: atual.nome, preco: final.valor.preco, cupom: final.valor.cupom, origem: "zaps" });
  ok(p, `Compra feita: ${atual.nome}. Saldo: ${fmt(d.valor)}.`);
  await aqui();
}

// ------------------------------------------------------------------ equipe
export async function menuLojaAdmin(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "loja.gerenciar")) return;
  const produtos = loja.listarProdutos(kv);
  await menu(
    p,
    "Loja (equipe)",
    `§7${produtos.length} produto(s) · ${loja.listarCupons(kv).length} cupom(ns) · ${loja.entregasPendentes(kv).length} entrega(s) externa(s) pendente(s)`,
    [
      { texto: "§bNovo produto", icone: "mais", ao: () => novoProduto(p, voltar) },
      { texto: "Produtos", icone: "equipe", ao: () => produtosAdmin(p, voltar) },
      { texto: "Cupons", icone: "chave", ao: () => cuponsAdmin(p, voltar) },
      { texto: "Compras recentes", icone: "historico", ao: () => compras(p, voltar) },
    ],
    voltar,
  );
}

async function novoProduto(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "loja.gerenciar")) return;
  const kits = listarKits(kv);
  const ranks = listarRanks(kv);
  const v = await modal(
    p,
    novoModal("Novo produto")
      .textField("Nome", "Ex.: VIP 30 dias")
      .textField("Categoria", "Ex.: VIP", { defaultValue: "Geral" })
      .textField("Preço em Zaps", "Ex.: 500", { defaultValue: "100" })
      .dropdown("Tipo", ["Kit", "Rank"], { defaultValueIndex: 0 })
      .dropdown("Kit (se for Kit)", kits.length ? kits.map((k) => k.nome) : ["(nenhum kit criado)"], { defaultValueIndex: 0 })
      .dropdown("Rank (se for Rank)", ranks.map((r) => r.nome), { defaultValueIndex: 0 })
      .textField("Dias do rank (0 = permanente)", "Ex.: 30", { defaultValue: "30" }),
  );
  if (!v) return menuLojaAdmin(p, voltar);
  if (!exigir(p, "loja.gerenciar")) return;
  const tipo = Number(v[3]) === 0 ? "kit" : "rank";
  const ref = tipo === "kit" ? (kits[Number(v[4])]?.id ?? "") : (ranks[Number(v[5])]?.id ?? "");
  const r = loja.criarProduto(kv, { nome: String(v[0] ?? ""), categoria: String(v[1] ?? ""), preco: num(v[2]), tipo, ref, dias: num(v[6]) });
  if (!r.ok) erro(p, r.motivo);
  else {
    auditar(p, "loja.gerenciar", r.valor.nome, "criou produto", true);
    ok(p, "Produto criado.");
  }
  await menuLojaAdmin(p, voltar);
}

async function produtosAdmin(p: Player, voltar: Voltar): Promise<void> {
  const lista = loja.listarProdutos(kv);
  await listaPaginada(p, "Produtos", lista.length ? "§7Toque para editar." : "§7Nenhum produto.", lista, (x) => `${x.ativo ? "" : "§8(oculto) "}${x.nome}\n§8${fmt(x.preco)} · ${descricaoProduto(x)}`, (x) => detalheProduto(p, x, voltar), () => menuLojaAdmin(p, voltar));
}

async function detalheProduto(p: Player, x: loja.Produto, voltar: Voltar): Promise<void> {
  await menu(
    p,
    x.nome,
    `§7${descricaoProduto(x)}\n§7Preço: §e${fmt(x.preco)} §8· Categoria: ${x.categoria} · ${x.ativo ? "§aà venda" : "§coculto"}`,
    [
      {
        texto: "Editar nome, categoria e preço",
        icone: "config",
        ao: async () => {
          if (!exigir(p, "loja.gerenciar")) return;
          const v = await modal(p, novoModal("Editar produto").textField("Nome", "", { defaultValue: x.nome }).textField("Categoria", "", { defaultValue: x.categoria }).textField("Preço", "", { defaultValue: String(x.preco) }).toggle("À venda", { defaultValue: x.ativo }));
          if (!v) return produtosAdmin(p, voltar);
          const r = loja.editarProduto(kv, x.id, { nome: String(v[0] ?? ""), categoria: String(v[1] ?? ""), preco: num(v[2]), tipo: x.tipo, ref: x.ref, dias: x.dias }, v[3] === true);
          if (!r.ok) erro(p, r.motivo);
          else {
            auditar(p, "loja.gerenciar", x.nome, "editou produto", true);
            ok(p, "Produto atualizado.");
          }
          await produtosAdmin(p, voltar);
        },
      },
      {
        texto: "§cApagar",
        icone: "banir",
        ao: async () => {
          if (!exigir(p, "loja.gerenciar")) return;
          if (!(await confirmar(p, "Apagar produto", `Apagar §f${x.nome}§r da loja?`, "§cApagar"))) return detalheProduto(p, x, voltar);
          const r = loja.excluirProduto(kv, x.id);
          if (!r.ok) erro(p, r.motivo);
          else {
            auditar(p, "loja.gerenciar", x.nome, "apagou produto", true);
            ok(p, "Produto apagado.");
          }
          await produtosAdmin(p, voltar);
        },
      },
    ],
    () => produtosAdmin(p, voltar),
  );
}

async function cuponsAdmin(p: Player, voltar: Voltar): Promise<void> {
  const lista = loja.listarCupons(kv);
  const botoes: Botao[] = [
    {
      texto: "§bNovo cupom",
      icone: "mais",
      ao: async () => {
        if (!exigir(p, "loja.gerenciar")) return;
        const v = await modal(p, novoModal("Novo cupom").textField("Código", "Ex.: PROMO10").slider("Desconto (%)", 1, 90, { defaultValue: 10, valueStep: 1 }).textField("Máximo de usos (0 = ilimitado)", "0", { defaultValue: "0" }).textField("Válido por quantos dias (0 = sem vencimento)", "0", { defaultValue: "0" }));
        if (!v) return cuponsAdmin(p, voltar);
        const dias = num(v[3]);
        const r = loja.criarCupom(kv, String(v[0] ?? ""), Number(v[1]), num(v[2]), dias > 0 ? agora() + dias * DIA_MS : 0);
        if (!r.ok) erro(p, r.motivo);
        else {
          auditar(p, "loja.gerenciar", r.valor.codigo, `criou cupom de ${r.valor.pct}%`, true);
          ok(p, `Cupom ${r.valor.codigo} criado.`);
        }
        await cuponsAdmin(p, voltar);
      },
    },
    ...lista.map((c) => ({
      texto: `${c.codigo} §8(${c.pct}%)\n§8${c.usados}${c.max ? `/${c.max}` : ""} uso(s)${c.ate ? ` · até ${formatarData(c.ate)}` : ""}`,
      ao: async () => {
        if (!exigir(p, "loja.gerenciar")) return;
        if (await confirmar(p, "Apagar cupom", `Apagar o cupom §f${c.codigo}§r?`, "§cApagar")) {
          loja.excluirCupom(kv, c.codigo);
          auditar(p, "loja.gerenciar", c.codigo, "apagou cupom", true);
        }
        await cuponsAdmin(p, voltar);
      },
    })),
  ];
  await menu(p, "Cupons", "§7Toque em um cupom para apagá-lo.", botoes, () => menuLojaAdmin(p, voltar));
}

async function compras(p: Player, voltar: Voltar): Promise<void> {
  const h = loja.historicoCompras(kv, 15);
  const corpo = h.length ? h.map((c) => `§8${formatarData(c.t)} §f${c.jogador} §7comprou §f${c.produto} §e${c.preco}${c.cupom ? ` §8(${c.cupom})` : ""}${c.origem === "externa" ? " §d[externa]" : ""}`).join("\n") : "§7Nenhuma compra ainda.";
  await mensagem(p, "Compras recentes", corpo, () => menuLojaAdmin(p, voltar));
}

/**
 * Entregas vindas de pagamentos externos (BedBridge). Tenta entregar o que for possível; o que precisa do jogador online fica na fila.
 * Devolve quantas entregas foram concluídas.
 */
export function processarEntregas(): number {
  let feitas = 0;
  for (const e of loja.entregasPendentes(kv)) {
    const prod = loja.obterProduto(kv, e.produto);
    if (!prod) {
      loja.concluirEntrega(kv, e.id);
      continue;
    }
    const alvo = world.getAllPlayers().find((j) => j.name.toLowerCase() === e.jogador.toLowerCase());
    const id = alvo?.id ?? (prod.tipo === "rank" ? idPorNome(e.jogador) : undefined);
    if (!id) continue;
    if (entregarProduto(prod, id, alvo)) {
      loja.concluirEntrega(kv, e.id);
      loja.registrarCompra(kv, { t: agora(), jogador: e.jogador, produto: prod.nome, preco: prod.preco, origem: "externa" });
      alvo?.sendMessage(`§a[Loja] Seu pagamento foi confirmado: §f${prod.nome}§a entregue!`);
      feitas++;
    }
  }
  return feitas;
}

function idPorNome(nome: string): string | undefined {
  return todas(kv).find((f) => f.nome.toLowerCase() === nome.toLowerCase())?.id;
}
