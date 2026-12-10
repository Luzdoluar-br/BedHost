/** Kits: o jogador resgata; a equipe cria (copiando o próprio inventário), edita e apaga. Também a recompensa diária. */
import type { Player } from "@minecraft/server";
import * as dia from "../nucleo/diario.ts";
import * as kits from "../nucleo/kits.ts";
import { listar as listarRanks } from "../nucleo/ranks.ts";
import * as zap from "../nucleo/zap.ts";
import { formatarZap } from "../nucleo/zap.ts";
import { agora, auditar, exigir, kv } from "./contexto.ts";
import { confirmar, erro, mensagem, menu, modal, novoModal, ok, type Botao } from "./ui.ts";
import { darItens, espera, lerInventario, num, resumoItens, temRankMinimo } from "./util.ts";

type Voltar = () => void | Promise<void>;

/** Resgata um kit (confere rank, espera, "uma vez" e preço; devolve o preço se nenhum item puder ser entregue). */
export async function resgatarKit(p: Player, kit: kits.Kit): Promise<boolean> {
  const c = kits.verificar(kv, kit, p.id, agora(), temRankMinimo(p, kit.rank));
  if (!c.ok) {
    erro(p, c.restante ? `${c.motivo} Faltam ${espera(c.restante / 1000)}.` : c.motivo);
    return false;
  }
  if (kit.preco > 0) {
    const d = zap.debitar(kv, p.id, kit.preco, agora(), `Kit ${kit.nome}`, "compra");
    if (!d.ok) {
      erro(p, d.motivo);
      return false;
    }
  }
  const invalidos = darItens(p, kit.itens);
  if (invalidos >= kit.itens.length) {
    if (kit.preco > 0) zap.creditar(kv, p.id, kit.preco, agora(), `Estorno do kit ${kit.nome}`, "compra");
    erro(p, "Esse kit está com itens inválidos. Avise a equipe.");
    return false;
  }
  kits.registrarResgate(kv, kit, p.id, p.name, agora());
  ok(p, `Você resgatou o kit ${kit.nome}${invalidos ? ` (${invalidos} item(ns) inválido(s) foram pulados)` : ""}.`);
  return true;
}

export async function menuKitsJogador(p: Player, voltar: Voltar, admin: boolean): Promise<void> {
  const lista = kits.listar(kv);
  const botoes: Botao[] = [];
  for (const k of lista) {
    const c = kits.verificar(kv, k, p.id, agora(), temRankMinimo(p, k.rank));
    const estado = c.ok ? "§adisponível" : c.restante ? `§eem espera (${espera(c.restante / 1000)})` : `§c${c.motivo.includes("rank") ? "rank necessário" : "já resgatado"}`;
    botoes.push({
      texto: `${k.nome}\n${estado}${k.preco > 0 ? ` §8· ${formatarZap(k.preco)}` : ""}`,
      ao: () => detalheKit(p, k, voltar, admin),
    });
  }
  if (admin) botoes.unshift({ texto: "§bCriar kit com meu inventário", icone: "mais", ao: () => criarKit(p, voltar) });
  await menu(p, "Kits", lista.length ? "§7Toque em um kit para ver o que vem nele." : "§7Ainda não há kits.", botoes, voltar);
}

async function detalheKit(p: Player, k: kits.Kit, voltar: Voltar, admin: boolean): Promise<void> {
  const rank = k.rank ? listarRanks(kv).find((r) => r.id === k.rank)?.nome ?? k.rank : "qualquer um";
  const corpo = [`§7${resumoItens(k.itens)}`, `§7Preço: §e${k.preco > 0 ? formatarZap(k.preco) : "grátis"}`, `§7Espera: §f${k.espera > 0 ? espera(k.espera) : "nenhuma"}${k.unico ? " §8(uma vez só)" : ""}`, `§7Rank mínimo: §f${rank}`].join("\n");
  const botoes: Botao[] = [
    {
      texto: "§aResgatar",
      icone: "mais",
      ao: async () => {
        await resgatarKit(p, k);
        await menuKitsJogador(p, voltar, admin);
      },
    },
  ];
  if (admin) {
    botoes.push({ texto: "Editar regras", icone: "config", ao: () => editarKit(p, k, voltar) });
    botoes.push({ texto: "Trocar itens pelo meu inventário", icone: "mais", ao: () => trocarItens(p, k, voltar) });
    botoes.push({ texto: "§cApagar", icone: "banir", ao: () => apagarKit(p, k, voltar) });
  }
  await menu(p, k.nome, corpo, botoes, () => menuKitsJogador(p, voltar, admin));
}

function ranksParaEscolha(): { ids: (string | null)[]; nomes: string[] } {
  const r = listarRanks(kv);
  return { ids: [null, ...r.map((x) => x.id)], nomes: ["Qualquer um", ...r.map((x) => x.nome)] };
}

async function criarKit(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "kits.gerenciar")) return;
  const itens = lerInventario(p, kits.MAX_ITENS_KIT);
  if (!itens.length) {
    erro(p, "Seu inventário está vazio. Coloque no inventário o que o kit deve ter e tente de novo.");
    return menuKitsJogador(p, voltar, true);
  }
  const { ids, nomes } = ranksParaEscolha();
  const v = await modal(
    p,
    novoModal("Criar kit")
      .textField("Nome do kit", "Ex.: Inicial")
      .textField("Espera entre resgates (segundos, 0 = sem)", "Ex.: 86400", { defaultValue: "0" })
      .textField("Preço em Zaps (0 = grátis)", "Ex.: 0", { defaultValue: "0" })
      .dropdown("Rank mínimo", nomes, { defaultValueIndex: 0 })
      .toggle("Só uma vez por jogador", { defaultValue: false }),
  );
  if (!v) return menuKitsJogador(p, voltar, true);
  if (!exigir(p, "kits.gerenciar")) return;
  const r = kits.criar(kv, { nome: String(v[0] ?? ""), itens, espera: num(v[1]), preco: num(v[2]), rank: ids[Number(v[3])] ?? null, unico: v[4] === true });
  if (!r.ok) erro(p, r.motivo);
  else {
    auditar(p, "kits.gerenciar", r.valor.nome, `criou com ${itens.length} item(ns)`, true);
    ok(p, `Kit ${r.valor.nome} criado com: ${resumoItens(itens)}.`);
  }
  await menuKitsJogador(p, voltar, true);
}

async function editarKit(p: Player, k: kits.Kit, voltar: Voltar): Promise<void> {
  if (!exigir(p, "kits.gerenciar")) return;
  const { ids, nomes } = ranksParaEscolha();
  const v = await modal(
    p,
    novoModal(`Editar ${k.nome}`)
      .textField("Nome do kit", "Nome", { defaultValue: k.nome })
      .textField("Espera (segundos)", "0", { defaultValue: String(k.espera) })
      .textField("Preço em Zaps", "0", { defaultValue: String(k.preco) })
      .dropdown("Rank mínimo", nomes, { defaultValueIndex: Math.max(0, ids.indexOf(k.rank)) })
      .toggle("Só uma vez por jogador", { defaultValue: k.unico }),
  );
  if (!v) return detalheKit(p, k, voltar, true);
  if (!exigir(p, "kits.gerenciar")) return;
  const r = kits.editar(kv, k.id, { nome: String(v[0] ?? ""), itens: k.itens, espera: num(v[1]), preco: num(v[2]), rank: ids[Number(v[3])] ?? null, unico: v[4] === true });
  if (!r.ok) erro(p, r.motivo);
  else {
    auditar(p, "kits.gerenciar", r.valor.nome, "editou as regras", true);
    ok(p, "Kit atualizado.");
  }
  await menuKitsJogador(p, voltar, true);
}

async function trocarItens(p: Player, k: kits.Kit, voltar: Voltar): Promise<void> {
  if (!exigir(p, "kits.gerenciar")) return;
  const itens = lerInventario(p, kits.MAX_ITENS_KIT);
  if (!itens.length) {
    erro(p, "Seu inventário está vazio.");
    return detalheKit(p, k, voltar, true);
  }
  if (!(await confirmar(p, "Trocar itens", `O kit §f${k.nome}§r passará a ter:\n§7${resumoItens(itens)}`, "§aTrocar"))) return detalheKit(p, k, voltar, true);
  if (!exigir(p, "kits.gerenciar")) return;
  const r = kits.editar(kv, k.id, { nome: k.nome, itens, espera: k.espera, preco: k.preco, rank: k.rank, unico: k.unico });
  if (!r.ok) erro(p, r.motivo);
  else {
    auditar(p, "kits.gerenciar", k.nome, "trocou os itens", true);
    ok(p, "Itens do kit atualizados.");
  }
  await menuKitsJogador(p, voltar, true);
}

async function apagarKit(p: Player, k: kits.Kit, voltar: Voltar): Promise<void> {
  if (!exigir(p, "kits.gerenciar")) return;
  if (!(await confirmar(p, "Apagar kit", `Apagar o kit §f${k.nome}§r? Produtos da loja que entregam esse kit deixam de funcionar.`, "§cApagar"))) return detalheKit(p, k, voltar, true);
  const r = kits.excluir(kv, k.id);
  if (!r.ok) erro(p, r.motivo);
  else {
    auditar(p, "kits.gerenciar", k.nome, "apagou", true);
    ok(p, "Kit apagado.");
  }
  await menuKitsJogador(p, voltar, true);
}

// ------------------------------------------------------------------ recompensa diária
export async function menuDiario(p: Player, voltar: Voltar): Promise<void> {
  const cfg = dia.lerConfigDiario(kv);
  if (!cfg.ativo) return mensagem(p, "Recompensa diária", "§7A recompensa diária está desligada no momento.", voltar);
  const s = dia.situacao(kv, p.id, agora());
  const linhas = cfg.premios.map((v, i) => `${i + 1 === s.dia && !s.jaPegou ? "§e▶ " : i + 1 <= s.sequencia || (s.jaPegou && i + 1 <= s.dia) ? "§a✔ " : "§7  "}Dia ${i + 1}: ${formatarZap(v)}`);
  const kitFinal = cfg.kitFinal ? kits.obter(kv, cfg.kitFinal) : undefined;
  if (kitFinal) linhas.push(`§6Bônus ao completar: kit ${kitFinal.nome}`);
  const botoes: Botao[] = [];
  if (!s.jaPegou) {
    botoes.push({
      texto: `§aResgatar dia ${s.dia}`,
      icone: "mais",
      ao: async () => {
        const r = dia.resgatar(kv, p.id, agora());
        if (!r.ok) erro(p, r.motivo);
        else {
          zap.creditar(kv, p.id, r.valor.premio, agora(), `Recompensa diária (dia ${r.valor.dia})`, "recompensa");
          ok(p, `Dia ${r.valor.dia}: você ganhou ${formatarZap(r.valor.premio)}.`);
          if (r.valor.completou && r.valor.kitFinal) {
            const k = kits.obter(kv, r.valor.kitFinal);
            if (k) {
              darItens(p, k.itens);
              ok(p, `Sequência completa! Bônus: kit ${k.nome}.`);
            }
          }
        }
        await menuDiario(p, voltar);
      },
    });
  }
  await menu(p, "Recompensa diária", `${s.jaPegou ? "§aHoje você já resgatou. Volte amanhã!" : "§7Resgate todo dia sem falhar para ganhar mais."}\n\n${linhas.join("\n")}`, botoes, voltar);
}

export async function menuDiarioAdmin(p: Player, voltar: Voltar): Promise<void> {
  if (!exigir(p, "diario.gerenciar")) return;
  const c = dia.lerConfigDiario(kv);
  const lista = kits.listar(kv);
  const v = await modal(
    p,
    novoModal("Recompensa diária")
      .toggle("Ligada", { defaultValue: c.ativo })
      .textField("Prêmios por dia, separados por vírgula (1 a 14 dias)", "10, 15, 20, 25, 30, 40, 100", { defaultValue: c.premios.join(", ") })
      .dropdown("Kit extra ao completar a sequência", ["Nenhum", ...lista.map((k) => k.nome)], { defaultValueIndex: Math.max(0, lista.findIndex((k) => k.id === c.kitFinal) + 1) }),
  );
  if (!v) return voltar();
  if (!exigir(p, "diario.gerenciar")) return;
  const premios = String(v[1] ?? "").split(",").map((x) => num(x, -1)).filter((x) => x >= 0);
  const r = dia.gravarConfigDiario(kv, { ativo: v[0] === true, premios, kitFinal: lista[Number(v[2]) - 1]?.id ?? null });
  if (!r.ok) erro(p, r.motivo);
  else {
    auditar(p, "diario.gerenciar", undefined, `${premios.length} dias, ligada=${v[0] === true}`, true);
    ok(p, "Recompensa diária atualizada.");
  }
  await voltar();
}
