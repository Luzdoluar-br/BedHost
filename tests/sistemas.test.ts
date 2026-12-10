import assert from "node:assert/strict";
import { test } from "node:test";
import { MemoriaKV } from "../products/bedpanel/src/nucleo/armazenamento.ts";
import * as aut from "../products/bedpanel/src/nucleo/automaticas.ts";
import * as bk from "../products/bedpanel/src/nucleo/backup.ts";
import * as cla from "../products/bedpanel/src/nucleo/cla.ts";
import { Limitador, numeroDoDia, slug } from "../products/bedpanel/src/nucleo/comum.ts";
import * as dia from "../products/bedpanel/src/nucleo/diario.ts";
import * as ev from "../products/bedpanel/src/nucleo/eventos.ts";
import * as grp from "../products/bedpanel/src/nucleo/grupos.ts";
import * as hm from "../products/bedpanel/src/nucleo/homes.ts";
import * as kits from "../products/bedpanel/src/nucleo/kits.ts";
import * as loja from "../products/bedpanel/src/nucleo/loja.ts";
import * as mis from "../products/bedpanel/src/nucleo/missoes.ts";
import * as prot from "../products/bedpanel/src/nucleo/protecao.ts";
import * as rk from "../products/bedpanel/src/nucleo/ranks.ts";
import * as at from "../products/bedpanel/src/nucleo/atendimento.ts";
import * as vo from "../products/bedpanel/src/nucleo/votacoes.ts";
import * as zap from "../products/bedpanel/src/nucleo/zap.ts";

const T0 = Date.UTC(2026, 11, 10, 15, 0, 0); // quinta-feira 10/12/2026 12:00 (UTC-3)
const MIN = 60000;
const DIA = 86400000;

// ------------------------------------------------------------------ comum
test("comum: slug, dia do calendário e limitador", () => {
  assert.equal(slug("Super VIP!"), "super-vip");
  assert.equal(slug("***"), "item");
  assert.equal(numeroDoDia(T0), numeroDoDia(T0 + 3 * 3600000 - 1), "mesmo dia até a meia-noite de Brasília");
  assert.equal(numeroDoDia(T0 + DIA), numeroDoDia(T0) + 1);
  const l = new Limitador(2, 1000);
  assert.equal(l.usar("a", 0), 0);
  assert.equal(l.usar("a", 10), 0);
  assert.ok(l.usar("a", 20) > 0, "terceiro uso na janela é barrado");
  assert.equal(l.usar("a", 1001), 0, "depois da janela libera");
  assert.equal(l.usar("b", 20), 0, "chaves independentes");
});

// ------------------------------------------------------------------ Zap
test("zap: nome da moeda e formatação", () => {
  assert.equal(zap.MOEDA.id, "zap");
  assert.match(zap.formatarZap(1), /^1 Zap$/);
  assert.match(zap.formatarZap(2), /^2 Zaps$/);
  assert.match(zap.formatarZap(0), /^0 Zaps$/);
});

test("zap: creditar, debitar sem negativar e histórico", () => {
  const kv = new MemoriaKV();
  assert.equal(zap.saldo(kv, "10"), 0);
  assert.equal(zap.creditar(kv, "10", 50, T0, "teste").ok, true);
  assert.equal(zap.creditar(kv, "10", 0, T0, "x").ok, false, "valor zero");
  assert.equal(zap.creditar(kv, "10", 1.5, T0, "x").ok, false, "valor quebrado");
  assert.equal(zap.creditar(kv, "../x", 5, T0, "x").ok, false, "id inválido");
  assert.equal(zap.debitar(kv, "10", 80, T0, "x").ok, false, "sem saldo");
  assert.equal(zap.saldo(kv, "10"), 50, "falha não muda nada");
  assert.ok(zap.debitar(kv, "10", 20, T0, "compra").ok);
  assert.equal(zap.saldo(kv, "10"), 30);
  const h = zap.historico(kv, "10");
  assert.deepEqual(h.map((x) => x.v), [-20, 50]);
  assert.equal(zap.corrigir(kv, "10", 7, T0, "ajuste", "Staff").ok, true);
  assert.equal(zap.saldo(kv, "10"), 7);
  assert.equal(zap.corrigir(kv, "10", -1, T0, "x", "Staff").ok, false);
});

test("zap: transferência com taxa, limites e bloqueio", () => {
  const kv = new MemoriaKV();
  zap.creditar(kv, "1", 1000, T0, "início");
  zap.gravarConfigZap(kv, { transferencias: true, taxa: 10, maxTransferencia: 500, saldoInicial: 0 });
  const r = zap.transferir(kv, "1", "Ana", "2", "Beto", 100, T0);
  assert.ok(r.ok);
  assert.deepEqual(r.ok && r.valor, { enviado: 110, recebido: 100, taxa: 10 });
  assert.equal(zap.saldo(kv, "1"), 890);
  assert.equal(zap.saldo(kv, "2"), 100);
  assert.equal(zap.transferir(kv, "1", "Ana", "1", "Ana", 5, T0).ok, false, "para si mesmo");
  assert.equal(zap.transferir(kv, "1", "Ana", "2", "Beto", 600, T0).ok, false, "acima do máximo");
  assert.equal(zap.transferir(kv, "2", "Beto", "1", "Ana", 500, T0).ok, false, "sem saldo");
  assert.equal(zap.transferir(kv, "1", "Ana", "2", "Beto", -5, T0).ok, false, "negativo");
  zap.gravarConfigZap(kv, { transferencias: false, taxa: 0, maxTransferencia: 500, saldoInicial: 0 });
  assert.equal(zap.transferir(kv, "1", "Ana", "2", "Beto", 5, T0).ok, false, "bloqueadas pela equipe");
  const total = zap.totalCirculando(kv);
  assert.equal(total, 990, "a taxa sai de circulação (1000 - 10)");
});

test("zap: transferência interrompida é completada sem duplicar", () => {
  const kv = new MemoriaKV();
  zap.creditar(kv, "1", 100, T0, "início");
  zap.creditar(kv, "2", 5, T0, "início");
  // simula queda: o diário foi gravado e só o remetente foi atualizado
  kv.set("bp:zj", JSON.stringify({ v: 1, d: { de: "1", para: "2", deAntes: 100, paraAntes: 5, deDepois: 60, paraDepois: 45 } }));
  kv.set("bp:z:1", JSON.stringify({ v: 1, d: 60 }));
  assert.equal(zap.recuperarPendencia(kv), true);
  assert.equal(zap.saldo(kv, "1"), 60);
  assert.equal(zap.saldo(kv, "2"), 45, "o destinatário recebeu");
  assert.equal(zap.recuperarPendencia(kv), false, "rodar de novo não faz nada");
  assert.equal(zap.saldo(kv, "1") + zap.saldo(kv, "2"), 105, "nenhum Zap criado ou perdido");
});

test("zap: ranking ordena e ignora zerados", () => {
  const kv = new MemoriaKV();
  zap.creditar(kv, "1", 10, T0, "a");
  zap.creditar(kv, "2", 30, T0, "a");
  zap.creditar(kv, "3", 20, T0, "a");
  const r = zap.ranking(kv, 2, (id) => `J${id}`);
  assert.deepEqual(r.map((x) => x.id), ["2", "3"]);
});

// ------------------------------------------------------------------ kits
test("kits: criar, validar itens, espera, uma vez e rank", () => {
  const kv = new MemoriaKV();
  assert.equal(kits.criar(kv, { nome: "Vazio", itens: [], espera: 0, rank: null, preco: 0, unico: false }).ok, false, "sem itens");
  assert.equal(kits.criar(kv, { nome: "Ruim", itens: [{ t: "pão", q: 1 }], espera: 0, rank: null, preco: 0, unico: false }).ok, false, "item inválido");
  assert.equal(kits.criar(kv, { nome: "Ruim", itens: [{ t: "minecraft:bread", q: 99 }], espera: 0, rank: null, preco: 0, unico: false }).ok, false, "quantidade acima de 64");
  const c = kits.criar(kv, { nome: "Inicial", itens: [{ t: "minecraft:bread", q: 16 }], espera: 3600, rank: "vip", preco: 0, unico: false });
  assert.ok(c.ok);
  const kit = c.ok ? c.valor : (undefined as never);
  assert.equal(kits.criar(kv, { nome: "inicial", itens: [{ t: "minecraft:bread", q: 1 }], espera: 0, rank: null, preco: 0, unico: false }).ok, false, "nome repetido");
  assert.equal(kits.verificar(kv, kit, "5", T0, false).ok, false, "sem o rank");
  assert.equal(kits.verificar(kv, kit, "5", T0, true).ok, true);
  kits.registrarResgate(kv, kit, "5", "Ana", T0);
  const espera = kits.verificar(kv, kit, "5", T0 + 10 * MIN, true);
  assert.ok(!espera.ok && espera.restante !== undefined && espera.restante > 0, "em espera");
  assert.equal(kits.verificar(kv, kit, "5", T0 + 3600 * 1000 + 1, true).ok, true, "depois da espera");
  const u = kits.criar(kv, { nome: "Único", itens: [{ t: "minecraft:diamond", q: 1 }], espera: 0, rank: null, preco: 0, unico: true });
  assert.ok(u.ok);
  if (u.ok) {
    kits.registrarResgate(kv, u.valor, "5", "Ana", T0);
    assert.equal(kits.verificar(kv, u.valor, "5", T0 + 99 * DIA, true).ok, false, "uma vez só");
  }
  assert.equal(kits.historicoResgates(kv).length, 2);
  assert.ok(kits.excluir(kv, kit.id).ok);
  assert.equal(kits.obter(kv, kit.id), undefined);
});

// ------------------------------------------------------------------ recompensa diária
test("diário: sequência, reinício, uma vez por dia e prêmio final", () => {
  const kv = new MemoriaKV();
  const g = dia.gravarConfigDiario(kv, { ativo: true, premios: [10, 20, 30], kitFinal: "bonus" });
  assert.ok(g.ok);
  assert.equal(dia.gravarConfigDiario(kv, { ativo: true, premios: [], kitFinal: null }).ok, false);
  const r1 = dia.resgatar(kv, "7", T0);
  assert.deepEqual(r1.ok && r1.valor, { dia: 1, premio: 10, completou: false, kitFinal: null });
  assert.equal(dia.resgatar(kv, "7", T0 + 2 * 3600000).ok, false, "já pegou hoje");
  assert.equal(dia.situacao(kv, "7", T0).jaPegou, true);
  const r2 = dia.resgatar(kv, "7", T0 + DIA);
  assert.equal(r2.ok && r2.valor.dia, 2);
  const r3 = dia.resgatar(kv, "7", T0 + 2 * DIA);
  assert.deepEqual(r3.ok && r3.valor, { dia: 3, premio: 30, completou: true, kitFinal: "bonus" });
  const r4 = dia.resgatar(kv, "7", T0 + 3 * DIA);
  assert.equal(r4.ok && r4.valor.dia, 1, "depois do ciclo recomeça");
  const r5 = dia.resgatar(kv, "7", T0 + 6 * DIA);
  assert.equal(r5.ok && r5.valor.dia, 1, "faltou um dia: a sequência volta ao começo");
  dia.gravarConfigDiario(kv, { ativo: false, premios: [10], kitFinal: null });
  assert.equal(dia.resgatar(kv, "8", T0).ok, false, "desligada");
});

// ------------------------------------------------------------------ grupos
test("grupos: criar, ações fixas ficam de fora, membros e exclusão", () => {
  const kv = new MemoriaKV();
  assert.equal(grp.criar(kv, { nome: "Dono demais", nivel: 4, acoes: [] }).ok, false, "grupo não pode ter nível de Dono");
  const g = grp.criar(kv, { nome: "Suporte", nivel: 1, acoes: ["mod.banir", "admin.config", "painel.abrir", "naoexiste"] });
  assert.ok(g.ok);
  const grupo = g.ok ? g.valor : (undefined as never);
  assert.deepEqual(grupo.acoes, ["mod.banir"], "ações fixas e inexistentes saem");
  assert.equal(grp.criar(kv, { nome: "suporte", nivel: 1, acoes: [] }).ok, false, "nome repetido");
  assert.ok(grp.atribuir(kv, "3", grupo.id).ok);
  assert.equal(grp.grupoDe(kv, "3")?.id, grupo.id);
  assert.equal(grp.grupoLibera(grp.grupoDe(kv, "3"), "mod.banir"), true);
  assert.equal(grp.grupoLibera(grp.grupoDe(kv, "3"), "mod.expulsar"), false);
  assert.equal(grp.nivelComGrupo(0, grupo), 1);
  assert.equal(grp.nivelComGrupo(4, grupo), 4, "Dono nunca é rebaixado");
  assert.deepEqual(grp.membros(kv, grupo.id), ["3"]);
  assert.equal(grp.atribuir(kv, "3", "naoexiste").ok, false);
  assert.ok(grp.excluir(kv, grupo.id).ok);
  assert.equal(grp.grupoDe(kv, "3"), undefined, "quem era do grupo volta a não ter");
});

// ------------------------------------------------------------------ clãs
test("clãs: criação com validações e unicidade", () => {
  const kv = new MemoriaKV();
  const L = { id: "1", nome: "Ana" };
  assert.equal(cla.criar(kv, L, { nome: "A", tag: "AB", cor: "6", descricao: "" }, T0).ok, false, "nome curto");
  assert.equal(cla.criar(kv, L, { nome: "Lobos", tag: "a", cor: "6", descricao: "" }, T0).ok, false, "tag curta");
  assert.equal(cla.criar(kv, L, { nome: "Lobos", tag: "LOB", cor: "z", descricao: "" }, T0).ok, false, "cor inválida");
  const c = cla.criar(kv, L, { nome: "Lobos", tag: "lob", cor: "6", descricao: "§cGrande clã" }, T0);
  assert.ok(c.ok);
  assert.equal(c.ok && c.valor.tag, "LOB", "tag em maiúsculas");
  assert.equal(c.ok && c.valor.descricao, "Grande clã", "texto limpo");
  assert.equal(cla.criar(kv, { id: "2", nome: "Beto" }, { nome: "lobos", tag: "XYZ", cor: "6", descricao: "" }, T0).ok, false, "nome repetido");
  assert.equal(cla.criar(kv, { id: "2", nome: "Beto" }, { nome: "Outros", tag: "LOB", cor: "6", descricao: "" }, T0).ok, false, "tag repetida");
  assert.equal(cla.criar(kv, L, { nome: "Segundo", tag: "SEG", cor: "6", descricao: "" }, T0).ok, false, "já está em um clã");
  assert.equal(cla.claDe(kv, "1")?.nome, "Lobos");
});

test("clãs: convites, pedidos, hierarquia, liderança, banco e dissolução", () => {
  const kv = new MemoriaKV();
  const c = cla.criar(kv, { id: "1", nome: "Ana" }, { nome: "Lobos", tag: "LOB", cor: "6", descricao: "" }, T0);
  assert.ok(c.ok);
  const id = c.ok ? c.valor.id : "";
  // recruta não convida; o líder sim
  assert.ok(cla.convidar(kv, id, "1", { id: "2", nome: "Beto" }, T0).ok);
  assert.equal(cla.convitesPendentes(kv, "2", T0).length, 1);
  assert.equal(cla.convitesPendentes(kv, "2", T0 + cla.VALIDADE_CONVITE + 1).length, 0, "convite vence");
  assert.ok(cla.aceitarConvite(kv, { id: "2", nome: "Beto" }, id, T0).ok);
  assert.equal(cla.papelDe(cla.obter(kv, id) as cla.Cla, "2"), "recruta");
  assert.equal(cla.convidar(kv, id, "2", { id: "3", nome: "Caio" }, T0).ok, false, "recruta não convida");
  // pedido de entrada
  assert.ok(cla.solicitarEntrada(kv, { id: "3", nome: "Caio" }, id, T0).ok);
  assert.equal(cla.solicitarEntrada(kv, { id: "3", nome: "Caio" }, id, T0).ok, false, "pedido repetido");
  assert.equal(cla.responderSolicitacao(kv, id, "2", "3", true, T0).ok, false, "recruta não aprova");
  assert.ok(cla.responderSolicitacao(kv, id, "1", "3", true, T0).ok);
  assert.equal(cla.claDe(kv, "3")?.id, id);
  // promoções: só abaixo do próprio papel
  assert.ok(cla.mudarPapel(kv, id, "1", "2", "vice", T0).ok);
  assert.equal(cla.mudarPapel(kv, id, "2", "3", "vice", T0).ok, false, "vice não promove a vice");
  assert.ok(cla.mudarPapel(kv, id, "2", "3", "oficial", T0).ok);
  assert.equal(cla.mudarPapel(kv, id, "1", "3", "lider", T0).ok, false, "líder só por transferência");
  // expulsão respeita hierarquia
  assert.equal(cla.expulsar(kv, id, "3", "2", T0).ok, false, "oficial não expulsa vice");
  assert.equal(cla.expulsar(kv, id, "3", "1", T0).ok, false, "ninguém expulsa o líder");
  // banco e XP
  assert.ok(cla.depositar(kv, id, "3", 100, T0).ok);
  assert.equal(cla.obter(kv, id)?.banco, 100);
  assert.equal(cla.obter(kv, id)?.xp, 10);
  assert.equal(cla.sacar(kv, id, "3", 10, T0).ok, false, "oficial não saca");
  assert.ok(cla.sacar(kv, id, "2", 40, T0).ok);
  assert.equal(cla.sacar(kv, id, "2", 999, T0).ok, false, "mais que o banco");
  // liderança
  assert.equal(cla.sair(kv, "1", T0).ok, false, "líder não pode sair");
  assert.ok(cla.transferirLideranca(kv, id, "1", "2", T0).ok);
  assert.equal(cla.papelDe(cla.obter(kv, id) as cla.Cla, "2"), "lider");
  assert.equal(cla.papelDe(cla.obter(kv, id) as cla.Cla, "1"), "vice");
  assert.ok(cla.sair(kv, "1", T0).ok);
  assert.equal(cla.claDe(kv, "1"), undefined);
  // dissolver devolve o banco
  assert.equal(cla.dissolver(kv, id, "3").ok, false, "só o líder");
  const d = cla.dissolver(kv, id, "2");
  assert.ok(d.ok && d.valor.banco === 60);
  assert.equal(cla.claDe(kv, "2"), undefined);
  assert.equal(cla.listar(kv).length, 0);
});

test("clãs: aliança e rivalidade, nível e limite de membros", () => {
  const kv = new MemoriaKV();
  const a = cla.criar(kv, { id: "1", nome: "A" }, { nome: "Alfa", tag: "ALF", cor: "a", descricao: "" }, T0);
  const b = cla.criar(kv, { id: "2", nome: "B" }, { nome: "Beta", tag: "BET", cor: "b", descricao: "" }, T0);
  assert.ok(a.ok && b.ok);
  const ia = a.ok ? a.valor.id : "";
  const ib = b.ok ? b.valor.id : "";
  assert.ok(cla.relacionar(kv, ia, "1", ib, "aliado", T0).ok);
  assert.deepEqual(cla.obter(kv, ia)?.aliados, [ib]);
  assert.ok(cla.relacionar(kv, ia, "1", ib, "rival", T0).ok);
  assert.deepEqual(cla.obter(kv, ia)?.aliados, [], "aliado e rival juntos não existe");
  assert.equal(cla.relacionar(kv, ia, "2", ib, "aliado", T0).ok, false, "só o líder");
  assert.equal(cla.nivelDoCla(0), 1);
  assert.equal(cla.nivelDoCla(50), 2);
  assert.ok(cla.nivelDoCla(10_000_000) <= 20);
  cla.darXp(kv, ia, 200);
  assert.ok(cla.maxMembros(cla.obter(kv, ia) as cla.Cla) > 8, "nível maior abre vagas");
  const tab = cla.tabelaPublica(kv);
  assert.equal(tab[ia]?.tag, "ALF");
});

// ------------------------------------------------------------------ loja
test("loja: produtos, cupons e preço final", () => {
  const kv = new MemoriaKV();
  assert.equal(loja.criarProduto(kv, { nome: "X", categoria: "", preco: 10, tipo: "kit", ref: "k", dias: 0 }).ok, false, "nome curto");
  assert.equal(loja.criarProduto(kv, { nome: "Sem ref", categoria: "", preco: 10, tipo: "kit", ref: "", dias: 0 }).ok, false, "sem o que entregar");
  const p = loja.criarProduto(kv, { nome: "Kit Inicial", categoria: "Kits", preco: 100, tipo: "kit", ref: "inicial", dias: 5 });
  assert.ok(p.ok);
  const prod = p.ok ? p.valor : (undefined as never);
  assert.equal(prod.dias, 0, "dias só valem para rank");
  assert.equal(loja.criarCupom(kv, "ab", 10, 0, 0).ok, false, "código curto");
  assert.equal(loja.criarCupom(kv, "PROMO", 95, 0, 0).ok, false, "desconto demais");
  assert.ok(loja.criarCupom(kv, "promo10", 10, 2, T0 + DIA).ok);
  assert.equal(loja.criarCupom(kv, "PROMO10", 20, 0, 0).ok, false, "código repetido");
  const sem = loja.precoFinal(kv, prod, undefined, T0);
  assert.deepEqual(sem.ok && sem.valor, { preco: 100 });
  const com = loja.precoFinal(kv, prod, "promo10", T0);
  assert.deepEqual(com.ok && com.valor, { preco: 90, cupom: "PROMO10" });
  assert.equal(loja.precoFinal(kv, prod, "nao", T0).ok, false);
  assert.equal(loja.precoFinal(kv, prod, "PROMO10", T0 + 2 * DIA).ok, false, "venceu");
  loja.consumirCupom(kv, "PROMO10");
  loja.consumirCupom(kv, "PROMO10");
  assert.equal(loja.precoFinal(kv, prod, "PROMO10", T0).ok, false, "usos esgotados");
  const rank = loja.criarProduto(kv, { nome: "VIP 30 dias", categoria: "VIP", preco: 500, tipo: "rank", ref: "vip", dias: 30 });
  assert.ok(rank.ok && rank.valor.dias === 30);
  loja.registrarCompra(kv, { t: T0, jogador: "Ana", produto: prod.id, preco: 90, origem: "zaps" });
  assert.equal(loja.historicoCompras(kv).length, 1);
});

test("loja: entrega externa só entra uma vez e exige produto e id válidos", () => {
  const kv = new MemoriaKV();
  const p = loja.criarProduto(kv, { nome: "VIP Mensal", categoria: "VIP", preco: 0, tipo: "rank", ref: "vip", dias: 30 });
  assert.ok(p.ok);
  const id = p.ok ? p.valor.id : "";
  assert.equal(loja.enfileirarEntrega(kv, { id: "x", jogador: "Ana", produto: id }).ok, false, "id curto demais");
  assert.equal(loja.enfileirarEntrega(kv, { id: "pagamento-001", jogador: "Ana", produto: "naoexiste" }).ok, false, "produto desconhecido");
  const a = loja.enfileirarEntrega(kv, { id: "pagamento-001", jogador: "Ana", produto: id });
  assert.deepEqual(a.ok && a.valor, true);
  const b = loja.enfileirarEntrega(kv, { id: "pagamento-001", jogador: "Ana", produto: id });
  assert.deepEqual(b.ok && b.valor, false, "mesma notificação repetida não entrega de novo");
  assert.equal(loja.entregasPendentes(kv).length, 1);
  loja.concluirEntrega(kv, "pagamento-001");
  assert.equal(loja.entregasPendentes(kv).length, 0);
  const c = loja.enfileirarEntrega(kv, { id: "pagamento-001", jogador: "Ana", produto: id });
  assert.deepEqual(c.ok && c.valor, false, "continua lembrando que já entregou");
});

// ------------------------------------------------------------------ ranks com validade
test("ranks: rank temporário vence sozinho", () => {
  const kv = new MemoriaKV();
  assert.ok(rk.atribuir(kv, "9", "vip", T0 + 30 * DIA).ok);
  assert.equal(rk.rankDe(kv, "9", T0).id, "vip");
  assert.equal(rk.fimDoRank(kv, "9"), T0 + 30 * DIA);
  assert.equal(rk.rankDe(kv, "9", T0 + 31 * DIA).id, rk.ID_PADRAO, "venceu");
  assert.equal(rk.rankDe(kv, "9").id, "vip", "sem 'agora' a validade não é checada (compatível)");
  assert.deepEqual(rk.contagens(kv), { vip: 1 });
  assert.ok(rk.excluir(kv, "vip").ok);
  assert.equal(rk.fimDoRank(kv, "9"), 0, "apagar o rank limpa a atribuição");
});

// ------------------------------------------------------------------ eventos
test("eventos: criar, inscrever, avisos, concluir e premiar", () => {
  const kv = new MemoriaKV();
  const base = { nome: "Torneio PvP", tipo: "pvp" as const, descricao: "", inicio: T0 + 30 * MIN, duracaoMin: 20, premios: [100, 50, 20], maxParticipantes: 2 };
  assert.equal(ev.criar(kv, { ...base, nome: "ab" }, T0).ok, false, "nome curto");
  assert.equal(ev.criar(kv, { ...base, inicio: T0 - DIA }, T0).ok, false, "no passado");
  const c = ev.criar(kv, base, T0);
  assert.ok(c.ok);
  const n = c.ok ? c.valor.n : 0;
  assert.ok(ev.inscrever(kv, n, { id: "1", nome: "Ana" }).ok);
  assert.equal(ev.inscrever(kv, n, { id: "1", nome: "Ana" }).ok, false, "duas vezes");
  assert.ok(ev.inscrever(kv, n, { id: "2", nome: "Beto" }).ok);
  assert.equal(ev.inscrever(kv, n, { id: "3", nome: "Caio" }).ok, false, "lotado");
  assert.deepEqual(ev.avancar(kv, T0 + 5 * MIN), [], "ainda é cedo");
  assert.equal(ev.avancar(kv, T0 + 21 * MIN)[0]?.tipo, "aviso10");
  assert.deepEqual(ev.avancar(kv, T0 + 22 * MIN), [], "avisa só uma vez");
  assert.equal(ev.avancar(kv, T0 + 31 * MIN)[0]?.tipo, "inicio");
  assert.equal(ev.obter(kv, n)?.estado, "ativo");
  assert.equal(ev.avancar(kv, T0 + 51 * MIN + 1)[0]?.tipo, "tempoEsgotado");
  assert.equal(ev.concluir(kv, n, ["9"]).ok, false, "só inscritos ganham");
  assert.equal(ev.concluir(kv, n, ["1", "1"]).ok, false, "repetido");
  const r = ev.concluir(kv, n, ["2", "1"]);
  assert.deepEqual(r.ok && r.valor.map((v) => [v.nome, v.lugar, v.premio]), [["Beto", 1, 100], ["Ana", 2, 50]]);
  assert.equal(ev.obter(kv, n)?.estado, "encerrado");
  assert.equal(ev.concluir(kv, n, ["1"]).ok, false, "já encerrado");
  assert.equal(ev.cancelar(kv, n).ok, false);
});

// ------------------------------------------------------------------ missões
test("missões: progresso, ciclos, prêmio único por ciclo e ranking", () => {
  const kv = new MemoriaKV();
  assert.equal(mis.criar(kv, { nome: "Ab", tipo: "diaria", objetivo: "matar", alvo: "qualquer", qtd: 1, premio: 1 }).ok, false, "nome curto");
  assert.equal(mis.criar(kv, { nome: "Zumbis", tipo: "diaria", objetivo: "matar", alvo: "zumbi", qtd: 1, premio: 1 }).ok, false, "alvo inválido");
  const d = mis.criar(kv, { nome: "Caçador", tipo: "diaria", objetivo: "matar", alvo: "minecraft:zombie", qtd: 3, premio: 25 });
  const s = mis.criar(kv, { nome: "Mineiro", tipo: "semanal", objetivo: "minerar", alvo: "qualquer", qtd: 5, premio: 100 });
  const e = mis.criar(kv, { nome: "Veterano", tipo: "especial", objetivo: "jogar", alvo: "x", qtd: 2, premio: 500 });
  assert.ok(d.ok && s.ok && e.ok);
  assert.equal(mis.registrar(kv, "1", "matar", "minecraft:creeper", 5, T0).length, 0, "alvo errado não conta");
  assert.equal(mis.registrar(kv, "1", "matar", "minecraft:zombie", 2, T0).length, 0);
  const feito = mis.registrar(kv, "1", "matar", "minecraft:zombie", 1, T0);
  assert.deepEqual(feito.map((m) => m.nome), ["Caçador"]);
  assert.equal(mis.registrar(kv, "1", "matar", "minecraft:zombie", 9, T0).length, 0, "prêmio só uma vez no ciclo");
  assert.equal(mis.registrar(kv, "1", "matar", "minecraft:zombie", 3, T0 + DIA).length, 1, "novo dia, nova rodada");
  assert.equal(mis.registrar(kv, "1", "minerar", "minecraft:stone", 5, T0).length, 1, "alvo 'qualquer'");
  assert.equal(mis.registrar(kv, "1", "minerar", "minecraft:stone", 5, T0 + DIA).length, 0, "semanal: ainda é a mesma semana");
  assert.equal(mis.registrar(kv, "1", "minerar", "minecraft:stone", 5, T0 + 7 * DIA).length, 1, "semana nova");
  assert.equal(mis.registrar(kv, "1", "jogar", "qualquer", 2, T0).length, 1);
  assert.equal(mis.registrar(kv, "1", "jogar", "qualquer", 2, T0 + 90 * DIA).length, 0, "conquista só uma vez na vida");
  assert.equal(mis.totalConcluidas(kv, "1"), 5);
  const est = mis.estadoDoJogador(kv, "1", T0 + 7 * DIA);
  assert.equal(est.find((x) => x.missao.nome === "Mineiro")?.completa, true);
  assert.equal(est.find((x) => x.missao.nome === "Caçador")?.completa, false, "outro dia: zerou");
  mis.registrar(kv, "2", "jogar", "qualquer", 2, T0);
  assert.deepEqual(mis.ranking(kv, 5, (id) => id).map((r) => r.id), ["1", "2"]);
  assert.ok(mis.alternar(kv, d.ok ? d.valor.id : "").ok);
  assert.equal(mis.registrar(kv, "3", "matar", "minecraft:zombie", 9, T0).length, 0, "desativada");
});

// ------------------------------------------------------------------ votações
test("votações: voto único, prazo, resultado e fechamento automático", () => {
  const kv = new MemoriaKV();
  assert.equal(vo.criar(kv, "oi", ["a", "b"], 10, "Staff", T0).ok, false, "pergunta curta");
  assert.equal(vo.criar(kv, "Qual mapa?", ["a"], 10, "Staff", T0).ok, false, "poucas opções");
  assert.equal(vo.criar(kv, "Qual mapa?", ["a", "A"], 10, "Staff", T0).ok, false, "opções repetidas");
  const c = vo.criar(kv, "Qual mapa?", ["Deserto", "Neve", "Selva"], 10, "Staff", T0);
  assert.ok(c.ok);
  const n = c.ok ? c.valor.n : 0;
  assert.ok(vo.votar(kv, n, "1", 1, T0).ok);
  assert.equal(vo.votar(kv, n, "1", 2, T0).ok, false, "um voto só");
  assert.equal(vo.votar(kv, n, "2", 9, T0).ok, false, "opção inexistente");
  assert.ok(vo.votar(kv, n, "2", 1, T0).ok);
  assert.ok(vo.votar(kv, n, "3", 0, T0).ok);
  assert.deepEqual(vo.contagem(vo.obter(kv, n) as vo.Votacao), [1, 2, 0]);
  assert.equal(vo.votar(kv, n, "4", 0, T0 + 11 * MIN).ok, false, "depois do prazo");
  assert.equal(vo.fecharVencidas(kv, T0 + 11 * MIN).length, 1);
  assert.equal(vo.fecharVencidas(kv, T0 + 12 * MIN).length, 0);
  assert.equal(vo.encerrar(kv, n).ok, false, "já fechada");
});

// ------------------------------------------------------------------ tickets e sugestões
test("tickets: abrir, limite, conversa e fechar", () => {
  const kv = new MemoriaKV();
  assert.equal(at.abrirTicket(kv, { id: "1", nome: "Ana" }, "a", "curto", T0).ok, false);
  const a = at.abrirTicket(kv, { id: "1", nome: "Ana" }, "Perdi itens", "Morri na lava e perdi tudo", T0);
  assert.ok(a.ok);
  assert.ok(at.abrirTicket(kv, { id: "1", nome: "Ana" }, "Outro", "Segundo problema aqui", T0).ok);
  assert.equal(at.abrirTicket(kv, { id: "1", nome: "Ana" }, "Terceiro", "Mais um problema", T0).ok, false, "limite de abertos");
  const n = a.ok ? a.valor.n : 0;
  const r = at.responderTicket(kv, n, { nome: "Staff", staff: true }, "Vamos devolver!", T0 + MIN);
  assert.equal(r.ok && r.valor.estado, "respondido");
  const r2 = at.responderTicket(kv, n, { nome: "Ana", staff: false }, "Obrigada", T0 + 2 * MIN);
  assert.equal(r2.ok && r2.valor.estado, "aberto", "resposta do jogador reabre");
  assert.ok(at.fecharTicket(kv, n).ok);
  assert.equal(at.responderTicket(kv, n, { nome: "Staff", staff: true }, "ok", T0).ok, false, "fechado");
  assert.ok(at.abrirTicket(kv, { id: "1", nome: "Ana" }, "Terceiro", "Mais um problema", T0).ok, "fechar libera vaga");
});

test("sugestões: criar, votar, não votar na própria e decidir", () => {
  const kv = new MemoriaKV();
  assert.equal(at.criarSugestao(kv, { id: "1", nome: "Ana" }, "curta", T0).ok, false);
  const s = at.criarSugestao(kv, { id: "1", nome: "Ana" }, "Adicionar um mercado no spawn", T0);
  assert.ok(s.ok);
  assert.equal(at.criarSugestao(kv, { id: "1", nome: "Ana" }, "Adicionar um mercado no spawn", T0).ok, false, "repetida");
  const n = s.ok ? s.valor.n : 0;
  assert.equal(at.votarSugestao(kv, n, "1", 1).ok, false, "própria");
  assert.ok(at.votarSugestao(kv, n, "2", 1).ok);
  assert.ok(at.votarSugestao(kv, n, "3", -1).ok);
  assert.ok(at.votarSugestao(kv, n, "3", 1).ok, "pode mudar o voto");
  assert.equal(at.placar(at.listarSugestoes(kv)[0] as at.Sugestao), 2);
  assert.ok(at.mudarEstadoSugestao(kv, n, "aceita").ok);
  assert.equal(at.votarSugestao(kv, n, "4", 1).ok, false, "decidida");
});

// ------------------------------------------------------------------ backup
test("backup: criar, validar, restaurar e detectar corrupção", () => {
  const kv = new MemoriaKV();
  zap.creditar(kv, "1", 100, T0, "início");
  kv.set("bp:teste", JSON.stringify({ v: 1, d: "x".repeat(40000 > 30000 ? 20000 : 10) }));
  kv.set("fora:coisa", "não entra");
  const b = bk.criar(kv, T0, "Teste");
  assert.ok(b.ok);
  const id = b.ok ? b.valor.id : "";
  assert.equal(bk.validar(kv, id), true);
  assert.ok((b.ok ? b.valor.partes : 0) >= 2, "dados grandes são divididos em partes");
  zap.creditar(kv, "1", 900, T0 + MIN, "depois");
  kv.set("bp:novo", "1");
  const r = bk.restaurar(kv, id, T0 + 2 * MIN);
  assert.ok(r.ok);
  assert.equal(zap.saldo(kv, "1"), 100, "voltou ao estado da cópia");
  assert.equal(kv.get("bp:novo"), undefined, "o que não estava na cópia sai");
  assert.equal(kv.get("fora:coisa"), "não entra", "chaves de fora do painel não são tocadas");
  assert.equal(bk.listar(kv).some((x) => x.rotulo === "Antes de restaurar"), true, "cópia automática antes de restaurar");
  // corrompe uma parte
  kv.set(`bk:${id}:0`, "lixo");
  assert.equal(bk.validar(kv, id), false);
  const antes = kv.get("bp:z:1");
  assert.equal(bk.restaurar(kv, id, T0 + 3 * MIN).ok, false, "recusa cópia danificada");
  assert.equal(kv.get("bp:z:1"), antes, "e não mexe em nada");
  assert.equal(bk.restaurar(kv, "naoexiste", T0).ok, false);
  for (let i = 0; i < 5; i++) bk.criar(kv, T0 + (10 + i) * MIN);
  assert.equal(bk.listar(kv).length, bk.MAX_BACKUPS, "guarda só as 3 últimas");
  assert.equal(kv.chaves("bk:").filter((k) => k.startsWith(`bk:${id}:`)).length, 0, "partes das antigas são apagadas");
  assert.equal(bk.soma("abc"), bk.soma("abc"));
  assert.notEqual(bk.soma("abc"), bk.soma("abd"));
});

// ------------------------------------------------------------------ proteção, homes e automáticas
test("proteção: configuração e área quadrada em volta do spawn", () => {
  const kv = new MemoriaKV();
  assert.deepEqual(prot.lerProtecao(kv), { spawnAtivo: false, raio: 16, semExplosoes: false, pvp: true });
  prot.gravarProtecao(kv, { spawnAtivo: true, raio: 9999, semExplosoes: true, pvp: false });
  assert.deepEqual(prot.lerProtecao(kv), { spawnAtivo: true, raio: 200, semExplosoes: true, pvp: false }, "raio limitado");
  assert.equal(prot.dentroDaProtecao(10, -10, 0, 0, 16), true);
  assert.equal(prot.dentroDaProtecao(17, 0, 0, 0, 16), false);
  assert.equal(prot.dentroDaProtecao(16, 16, 0, 0, 16), true, "borda conta");
});

test("homes: criar, limite, atualizar com o mesmo nome e apagar", () => {
  const kv = new MemoriaKV();
  const h = { nome: "Casa", x: 10.2, y: 64, z: -3.7, dim: "overworld" as const };
  assert.ok(hm.definir(kv, "1", h, 2).ok);
  assert.equal(hm.definir(kv, "1", { ...h, nome: "§c" }, 2).ok, false, "nome inválido");
  assert.ok(hm.definir(kv, "1", { ...h, nome: "Mina" }, 2).ok);
  assert.equal(hm.definir(kv, "1", { ...h, nome: "Terceira" }, 2).ok, false, "limite");
  assert.ok(hm.definir(kv, "1", { ...h, nome: "casa", x: 50 }, 2).ok, "mesmo nome atualiza sem gastar vaga");
  assert.equal(hm.listar(kv, "1").length, 2);
  assert.equal(hm.listar(kv, "1")[0]?.x, 50.5, "centraliza no bloco");
  assert.ok(hm.apagar(kv, "1", "MINA").ok);
  assert.equal(hm.apagar(kv, "1", "mina").ok, false);
  assert.deepEqual(hm.listar(kv, "2"), []);
});

test("mensagens automáticas: limites, intervalo mínimo e horário", () => {
  const kv = new MemoriaKV();
  assert.equal(aut.criar(kv, "oi", 30).ok, false);
  const m = aut.criar(kv, "Entre no nosso Discord!", 1);
  assert.ok(m.ok);
  assert.equal(m.ok && m.valor.minutos, aut.MIN_INTERVALO, "intervalo mínimo de 5 minutos");
  const lista = aut.listar(kv);
  assert.deepEqual(aut.vencidas(lista, new Map(), T0), [lista[0]?.id]);
  assert.deepEqual(aut.vencidas(lista, new Map([[lista[0]?.id as string, T0 - MIN]]), T0), [], "enviou há pouco");
  assert.ok(aut.alternar(kv, lista[0]?.id as string).ok);
  assert.deepEqual(aut.vencidas(aut.listar(kv), new Map(), T0), [], "desativada");
  assert.equal(aut.aplicarBoasVindas("Oi, {jogador}!", "Ana"), "Oi, Ana!");
  assert.equal(aut.gravarBoasVindas(kv, { ativa: true, texto: "a" }).ok, false);
  assert.ok(aut.gravarBoasVindas(kv, { ativa: false, texto: "Bem-vindo {jogador}" }).ok);
  assert.equal(aut.lerBoasVindas(kv).ativa, false);
});
