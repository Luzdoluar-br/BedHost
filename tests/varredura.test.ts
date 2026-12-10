/** Regressões achadas na varredura geral de 10/12/2026: cada teste cobre um bug real que existia. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { AntiSpam } from "../products/bedchat/src/nucleo/antispam.ts";
import { processar, type Entrada, type Remetente } from "../products/bedchat/src/nucleo/chat.ts";
import { configPadrao } from "../products/bedchat/src/nucleo/config.ts";
import { MemoriaKV } from "../products/bedpanel/src/nucleo/armazenamento.ts";
import * as cla from "../products/bedpanel/src/nucleo/cla.ts";
import * as rk from "../products/bedpanel/src/nucleo/ranks.ts";
import * as zap from "../products/bedpanel/src/nucleo/zap.ts";

const T = Date.UTC(2026, 11, 10, 15, 0, 0);
const base: Remetente = { id: "1", nome: "Ana", staff: false, mundo: "Overworld" };
const entrada = (mensagem: string, r: Remetente): Entrada => ({ remetente: r, mensagem, agora: T, hora: "12:00", nomesOnline: [r.nome] });

test("chat: jogador comum não fala no canal da equipe nem no VIP", () => {
  const cfg = configPadrao();
  const s = processar(entrada("$oi equipe", base), cfg, new AntiSpam(), {});
  assert.equal(s.acao, "bloquear", "canal da equipe é só da equipe");
  const v = processar(entrada("+oi vips", { ...base, vip: false }), cfg, new AntiSpam(), {});
  assert.equal(v.acao, "bloquear", "canal VIP é só de VIP");
  assert.equal(processar(entrada("+oi vips", { ...base, vip: true }), cfg, new AntiSpam(), {}).acao, "enviar");
  assert.equal(processar(entrada("$oi", { ...base, staff: true }), cfg, new AntiSpam(), {}).acao, "enviar", "a equipe pode");
  assert.equal(processar(entrada("+oi", { ...base, staff: true, vip: false }), cfg, new AntiSpam(), {}).acao, "enviar", "equipe entra no VIP");
});

test("zap: taxa arredondada para cima (enviar 1 Zap não escapa da taxa)", () => {
  const kv = new MemoriaKV();
  zap.gravarConfigZap(kv, { transferencias: true, taxa: 5, maxTransferencia: 1000, saldoInicial: 0 });
  zap.creditar(kv, "1", 100, T, "teste");
  const r = zap.transferir(kv, "1", "Ana", "2", "Beto", 1, T);
  assert.deepEqual(r.ok && r.valor, { enviado: 2, recebido: 1, taxa: 1 });
});

test("clã: depositar e sacar não gera XP infinito", () => {
  const kv = new MemoriaKV();
  const c = cla.criar(kv, { id: "1", nome: "Ana" }, { nome: "Lobos", tag: "LOB", cor: "6", descricao: "" }, T);
  assert.ok(c.ok);
  if (!c.ok) return;
  for (let i = 0; i < 20; i++) {
    assert.ok(cla.depositar(kv, c.valor.id, "1", 1000, T).ok);
    assert.ok(cla.sacar(kv, c.valor.id, "1", 1000, T).ok);
  }
  assert.equal(cla.obter(kv, c.valor.id)?.xp, 0, "depositar e sacar tudo deixa o XP onde estava");
});

test("clã: convite de um clã dissolvido não vale para um clã novo que reaproveitou o id", () => {
  const kv = new MemoriaKV();
  const a = cla.criar(kv, { id: "1", nome: "Ana" }, { nome: "Lobos", tag: "LOB", cor: "6", descricao: "" }, T);
  assert.ok(a.ok);
  if (!a.ok) return;
  assert.ok(cla.convidar(kv, a.valor.id, "1", { id: "3", nome: "Caio" }, T + 1000).ok);
  assert.ok(cla.dissolver(kv, a.valor.id, "1").ok);
  const b = cla.criar(kv, { id: "2", nome: "Beto" }, { nome: "Corvos", tag: "COR", cor: "5", descricao: "" }, T + 5000);
  assert.ok(b.ok);
  if (!b.ok) return;
  assert.equal(b.valor.id, a.valor.id, "o id foi reaproveitado (é o cenário do bug)");
  assert.equal(cla.convitesPendentes(kv, "3", T + 6000).length, 0, "o convite antigo não vira convite do clã novo");
  assert.equal(cla.aceitarConvite(kv, { id: "3", nome: "Caio" }, b.valor.id, T + 6000).ok, false);
});

test("serviço: entregas pendentes e ids aceitos sobrevivem a um reinício, sem duplicar", async () => {
  const { Filas } = await import("../services/bedbridge/src/nucleo.ts");
  let gravacoes = 0;
  const a = new Filas(100, () => gravacoes++);
  assert.equal(a.empurrarEntrega({ id: "pay_0001", jogador: "Ana", produto: "vip-30-dias" }), true);
  assert.equal(a.empurrarEntrega({ id: "pay_0002", jogador: "Beto", produto: "vip-30-dias" }), true);
  a.ack(["pay_0001"]);
  assert.ok(gravacoes >= 3, "grava ao entrar e ao confirmar");
  const salvo = JSON.parse(JSON.stringify(a.exportar()));
  const b = new Filas();
  b.restaurar(salvo);
  assert.deepEqual(b.pendentes().entregas.map((e) => e.id), ["pay_0002"], "só a não confirmada continua pendente");
  assert.equal(b.empurrarEntrega({ id: "pay_0001", jogador: "Ana", produto: "vip-30-dias" }), false, "webhook repetido depois do reinício não entrega de novo");
  b.restaurar({ entregas: [{ id: "x", jogador: "?", produto: "p" }, 42], vistos: [7] }); // lixo é ignorado
  assert.equal(b.pendentes().entregas.length, 1);
});

test("serviço: id de pagamento fora do formato que o jogo aceita é recusado já no webhook", async () => {
  const { lerPagamento } = await import("../services/bedbridge/src/nucleo.ts");
  const cfg = { porta: 1, tokenMc: "x".repeat(24), segredoPagamento: "s", produtos: { vip: "vip-30-dias" }, tolerancia: 600 };
  const corpo = (id: string): string => JSON.stringify({ id, jogador: "Ana", sku: "vip", status: "pago" });
  assert.equal(lerPagamento(corpo("pay_123456"), cfg, T).ok, true);
  assert.equal(lerPagamento(corpo("abc"), cfg, T).ok, false, "curto demais: o BedPanel recusaria");
  assert.equal(lerPagamento(corpo("pay:123.4"), cfg, T).ok, false, "pontos e dois-pontos: o BedPanel recusaria");
});

test("rank comprado: renovar soma ao tempo que sobra; permanente não é rebaixado por temporário", () => {
  const kv = new MemoriaKV();
  const DIA = 86_400_000;
  assert.ok(rk.atribuirCompra(kv, "9", "vip", 30, T).ok);
  assert.equal(rk.fimDoRank(kv, "9"), T + 30 * DIA);
  assert.ok(rk.atribuirCompra(kv, "9", "vip", 30, T + 10 * DIA).ok, "renova com 20 dias sobrando");
  assert.equal(rk.fimDoRank(kv, "9"), T + 60 * DIA, "20 que sobravam + 30 comprados, contados do fim antigo");
  assert.ok(rk.atribuirCompra(kv, "9", "vip", 30, T + 90 * DIA).ok, "depois de vencer, recomeça de agora");
  assert.equal(rk.fimDoRank(kv, "9"), T + 120 * DIA);
  assert.ok(rk.atribuirCompra(kv, "9", "vip", 0, T).ok, "compra permanente");
  assert.equal(rk.fimDoRank(kv, "9"), 0);
  assert.ok(rk.atribuirCompra(kv, "9", "vip", 30, T).ok);
  assert.equal(rk.fimDoRank(kv, "9"), 0, "temporário não tira o permanente");
  assert.equal(rk.atribuirCompra(kv, "9", "rank-que-nao-existe", 30, T).ok, false);
});

test("simulação: 6 jogadores fazendo 3000 operações aleatórias de Zaps nunca geram saldo negativo nem dinheiro do nada", () => {
  const kv = new MemoriaKV();
  zap.gravarConfigZap(kv, { transferencias: true, taxa: 7, maxTransferencia: 5000, saldoInicial: 0 });
  const ids = ["1", "2", "3", "4", "5", "6"];
  let semente = 12345;
  const rnd = (n: number): number => {
    semente = (Math.imul(semente, 1103515245) + 12345) >>> 0;
    return semente % n;
  };
  let entrou = 0;
  let saiu = 0; // gasto/taxa: dinheiro que sai de circulação
  for (let i = 0; i < 3000; i++) {
    const a = ids[rnd(6)] as string;
    const b = ids[rnd(6)] as string;
    const v = rnd(3) === 0 ? rnd(20) - 5 : rnd(900) + 1; // inclui valores inválidos (negativo, zero)
    const op = rnd(3);
    if (op === 0) {
      const r = zap.creditar(kv, a, v, T + i, "prêmio");
      if (r.ok) entrou += v;
    } else if (op === 1) {
      const r = zap.debitar(kv, a, v, T + i, "compra");
      if (r.ok) saiu += v;
    } else {
      const r = zap.transferir(kv, a, "A", b, "B", v, T + i);
      if (r.ok) saiu += r.valor.taxa;
    }
    for (const id of ids) assert.ok(zap.saldo(kv, id) >= 0, "saldo negativo");
  }
  assert.equal(zap.totalCirculando(kv), entrou - saiu, "o que existe = o que entrou - o que saiu (gasto e taxa)");
  assert.equal(zap.recuperarPendencia(kv), false, "nenhuma transferência ficou pela metade");
});

test("ranks: o padrão antigo (Jogador, sem símbolo) vira Membro com espada, mas rank editado pelo dono não é tocado", async () => {
  const { listar, ID_PADRAO } = await import("../products/bedpanel/src/nucleo/ranks.ts");
  const { GLYPHS } = await import("../products/bedpanel/src/nucleo/glyphs.ts");
  const kv = new MemoriaKV();
  const antigo = [
    { id: "dono", nome: "Dono", cor: "6", glyph: GLYPHS.indexOf("dono"), prefixo: "" },
    { id: "vip", nome: "VIP Ouro", cor: "e", glyph: GLYPHS.indexOf("vip"), prefixo: "" }, // o dono renomeou
    { id: ID_PADRAO, nome: "Jogador", cor: "f", glyph: null, prefixo: "" },
  ];
  kv.set("bp:rk", JSON.stringify({ v: 1, d: antigo }));
  const lista = listar(kv);
  const por = (id: string) => lista.find((r) => r.id === id);
  if (!lista.length || lista.length !== 3) {
    // a chave de armazenamento não é a esperada: o teste precisa ser ajustado, não ignorado
    assert.fail(`lista inesperada: ${JSON.stringify(lista.map((r) => r.id))}`);
  }
  assert.equal(por(ID_PADRAO)?.nome, "Membro");
  assert.equal(por("dono")?.glyph, GLYPHS.indexOf("icoroa"), "exemplo intocado passa para o símbolo");
  assert.equal(por("dono")?.placa, GLYPHS.indexOf("dono"), "e ganha a placa DONO em pixel art");
  assert.equal(por(ID_PADRAO)?.placa, GLYPHS.indexOf("membro"));
  assert.equal(por("vip")?.glyph, GLYPHS.indexOf("vip"), "rank renomeado pelo dono não muda");
  assert.equal(por("vip")?.placa, null, "nem ganha placa");
});

test("ranks: o padrão antigo (Jogador, sem símbolo) vira Membro com espada, mas rank editado pelo dono não é tocado", async () => {
  const { listar, ID_PADRAO } = await import("../products/bedpanel/src/nucleo/ranks.ts");
  const { GLYPHS } = await import("../products/bedpanel/src/nucleo/glyphs.ts");
  const kv = new MemoriaKV();
  const antigo = [
    { id: "dono", nome: "Dono", cor: "6", glyph: GLYPHS.indexOf("dono"), prefixo: "" },
    { id: "vip", nome: "VIP Ouro", cor: "e", glyph: GLYPHS.indexOf("vip"), prefixo: "" }, // o dono renomeou
    { id: ID_PADRAO, nome: "Jogador", cor: "f", glyph: null, prefixo: "" },
  ];
  kv.set("bp:rk", JSON.stringify({ v: 1, d: antigo }));
  const lista = listar(kv);
  const por = (id: string) => lista.find((r) => r.id === id);
  assert.equal(lista.length, 3);
  assert.equal(por(ID_PADRAO)?.nome, "Membro");
  assert.equal(por("dono")?.glyph, GLYPHS.indexOf("icoroa"), "exemplo intocado passa para o símbolo");
  assert.equal(por("dono")?.placa, GLYPHS.indexOf("dono"), "e ganha a placa DONO em pixel art");
  assert.equal(por(ID_PADRAO)?.placa, GLYPHS.indexOf("membro"));
  assert.equal(por("vip")?.glyph, GLYPHS.indexOf("vip"), "rank renomeado pelo dono não muda");
  assert.equal(por("vip")?.placa, null, "nem ganha placa");
});

test("chat: {tag} usa a placa em pixel art e cai para [Cargo] em texto quando o cargo não tem placa", async () => {
  const { renderizar, FORMATO_PADRAO: _ } = await import("../products/bedchat/src/nucleo/formato.ts").then((m) => ({ ...m, FORMATO_PADRAO: "" }));
  const { FORMATO_PADRAO } = await import("../products/bedchat/src/nucleo/config.ts");
  const base = { jogador: "Ana", mundo: "Overworld", hora: "12:00", mensagem: "oi" };
  const comPlaca = { id: "m", nome: "Membro", cor: "9", glyph: "\uE61A", placa: "\uE620", prefixo: "" };
  assert.equal(renderizar(FORMATO_PADRAO, { ...base, rank: comPlaca }), "§f\uE61A§r §f\uE620§r §9Ana§r §8»§r oi");
  const semPlaca = { ...comPlaca, nome: "Lenda", placa: "" };
  assert.equal(renderizar(FORMATO_PADRAO, { ...base, rank: semPlaca }), "§f\uE61A§r §9[Lenda]§r §9Ana§r §8»§r oi");
  assert.equal(renderizar(FORMATO_PADRAO, base), "§7Ana§r §8»§r oi", "sem rank: nome cinza e nada sobra no começo");
  void _;
});

test("rank mostrado: Dono da equipe aparece como Dono, não como Membro; rank escolhido vence; quem não é da equipe é Membro", async () => {
  const { rankEfetivo, atribuir } = await import("../products/bedpanel/src/nucleo/ranks.ts");
  const kv = new MemoriaKV();
  assert.equal(rankEfetivo(kv, "1", 4, T).id, "dono");
  assert.equal(rankEfetivo(kv, "1", 3, T).id, "administrador");
  assert.equal(rankEfetivo(kv, "1", 2, T).id, "moderador");
  assert.equal(rankEfetivo(kv, "1", 1, T).id, "ajudante");
  assert.equal(rankEfetivo(kv, "1", 0, T).nome, "Membro");
  assert.ok(atribuir(kv, "1", "vip").ok);
  assert.equal(rankEfetivo(kv, "1", 4, T).id, "vip", "o rank escolhido pela equipe vence o cargo");
});
