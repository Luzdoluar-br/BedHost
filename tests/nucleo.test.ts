import assert from "node:assert/strict";
import { test } from "node:test";
import * as aud from "../products/bedpanel/src/nucleo/auditoria.ts";
import { LIMITE_VALOR, MemoriaKV, gravar, ler } from "../products/bedpanel/src/nucleo/armazenamento.ts";
import * as bans from "../products/bedpanel/src/nucleo/banimentos.ts";
import { gravarConfig, lerConfig, sanearConfig } from "../products/bedpanel/src/nucleo/config.ts";
import * as hist from "../products/bedpanel/src/nucleo/historico.ts";
import * as jog from "../products/bedpanel/src/nucleo/jogadores.ts";
import {
  ACOES,
  LISTA_ACOES,
  NIVEL,
  nivelDasTags,
  nivelEfetivo,
  nivelMinimo,
  permitido,
  podeAgirSobre,
  podeAtribuir,
  sanearSobrescritas,
} from "../products/bedpanel/src/nucleo/niveis.ts";
import { formatarData, formatarDuracao, formatarRestante, normalizar, paraComando, sanitizar } from "../products/bedpanel/src/nucleo/texto.ts";
import * as warps from "../products/bedpanel/src/nucleo/warps.ts";

test("texto: sanitizar tira códigos de cor, quebras e limita o tamanho", () => {
  assert.equal(sanitizar("§cOi\n§lmundo\t!", 50), "Oi mundo !");
  assert.equal(sanitizar("a".repeat(100), 10).length, 10);
  assert.equal(sanitizar(undefined, 10), "");
  assert.equal(paraComando('ban "x" \\n', 50), "ban x n");
});

test("texto: formatação em português", () => {
  assert.equal(formatarDuracao(30), "30 s");
  assert.equal(formatarDuracao(3725), "1 h 02 min");
  assert.equal(formatarDuracao(90000), "1 d 1 h");
  assert.equal(formatarDuracao(-5), "0 s");
  assert.equal(formatarData(Date.UTC(2026, 11, 10, 17, 5)), "10/12/2026 14:05");
  assert.equal(formatarData(0), "nunca");
  assert.equal(formatarRestante(0, 5), "permanente");
  assert.equal(normalizar("  ÁrVoRe "), "arvore");
});

test("niveis: cargo vem da maior tag; operador vira dono só se a configuração permitir", () => {
  assert.equal(nivelDasTags(["x", "bedhost:moderador", "bedhost:ajudante"]), NIVEL.MODERADOR);
  assert.equal(nivelDasTags([]), 0);
  assert.equal(nivelEfetivo([], true, true), NIVEL.DONO);
  assert.equal(nivelEfetivo(["bedhost:ajudante"], true, false), NIVEL.AJUDANTE);
  assert.equal(nivelEfetivo([], false, true), 0);
});

test("niveis: permissões, sobrescritas e ações fixas", () => {
  assert.equal(permitido(NIVEL.AJUDANTE, "painel.abrir"), true);
  assert.equal(permitido(NIVEL.JOGADOR, "painel.abrir"), false);
  assert.equal(permitido(NIVEL.MODERADOR, "mod.banir"), false);
  assert.equal(permitido(NIVEL.MODERADOR, "mod.banir", { "mod.banir": 2 }), true);
  // ação fixa ignora sobrescrita (ninguém pode rebaixar quem altera as permissões)
  assert.equal(nivelMinimo("admin.permissoes", { "admin.permissoes": 1 }), NIVEL.DONO);
  assert.equal(nivelMinimo("painel.abrir", { "painel.abrir": 4 }), 1);
  // nunca dá para liberar uma ação para jogador comum (nível 0)
  assert.equal(nivelMinimo("mod.banir", { "mod.banir": 0 as never }), 3);
  for (const a of LISTA_ACOES) assert.ok(ACOES[a].descricao.length > 3);
});

test("niveis: hierarquia — só age sobre cargo menor e só concede cargo menor", () => {
  assert.equal(podeAgirSobre(NIVEL.MODERADOR, NIVEL.MODERADOR), false);
  assert.equal(podeAgirSobre(NIVEL.MODERADOR, NIVEL.AJUDANTE), true);
  assert.equal(podeAgirSobre(NIVEL.DONO, NIVEL.DONO), false);
  assert.equal(podeAtribuir(NIVEL.ADMINISTRADOR, NIVEL.JOGADOR, NIVEL.MODERADOR), true);
  assert.equal(podeAtribuir(NIVEL.ADMINISTRADOR, NIVEL.JOGADOR, NIVEL.ADMINISTRADOR), false); // não cria igual a si
  assert.equal(podeAtribuir(NIVEL.ADMINISTRADOR, NIVEL.ADMINISTRADOR, NIVEL.JOGADOR), false); // não rebaixa igual a si
  assert.equal(podeAtribuir(NIVEL.MODERADOR, NIVEL.AJUDANTE, NIVEL.AJUDANTE), false); // nada a mudar
});

test("niveis: sanearSobrescritas descarta lixo", () => {
  const s = sanearSobrescritas({ "mod.banir": 2, "acao.falsa": 1, "admin.config": 1, "mod.expulsar": 9, "mundo.hora": "3", "mod.desbanir": 3 });
  assert.deepEqual(s, { "mod.banir": 2 });
  assert.deepEqual(sanearSobrescritas("x"), {});
  assert.deepEqual(sanearSobrescritas(null), {});
});

test("armazenamento: versão, migração, corrupção e limite de tamanho", () => {
  const kv = new MemoriaKV();
  assert.deepEqual(ler(kv, "k", 1, () => [1]), [1]);
  assert.equal(gravar(kv, "k", 1, { a: 1 }), true);
  assert.deepEqual(ler(kv, "k", 1, () => null), { a: 1 });
  // migração v1 -> v2
  assert.deepEqual(ler<{ a: number; b: number }>(kv, "k", 2, () => ({ a: 0, b: 0 }), { 1: (d) => ({ ...(d as object), b: 7 }) }), { a: 1, b: 7 });
  // sem migração disponível: padrão (nunca explode)
  assert.deepEqual(ler(kv, "k", 3, () => "padrao", {}), "padrao");
  // dado de versão mais nova que o código não é destruído nem reinterpretado
  kv.set("novo", JSON.stringify({ v: 9, d: { x: 1 } }));
  assert.deepEqual(ler(kv, "novo", 1, () => null), { x: 1 });
  // lixo
  kv.set("lixo", "{não é json");
  assert.deepEqual(ler(kv, "lixo", 1, () => "ok"), "ok");
  kv.set("sem-versao", JSON.stringify({ d: 1 }));
  assert.equal(ler(kv, "sem-versao", 1, () => "ok"), "ok");
  // grande demais: recusa e não grava
  assert.equal(gravar(kv, "grande", 1, "x".repeat(LIMITE_VALOR)), false);
  assert.equal(kv.get("grande"), undefined);
});

test("config: padrão, sanitização e gravação", () => {
  const kv = new MemoriaKV();
  assert.equal(lerConfig(kv).opsSaoDonos, true);
  const c = sanearConfig({ opsSaoDonos: "sim", avisarEquipe: false, maxAuditoria: 99999, permissoes: { "mod.banir": 2, "x": 4 } });
  assert.deepEqual(c, { opsSaoDonos: true, avisarEquipe: false, visual: true, nomeComRank: true, glyphs: true, maxAuditoria: 300, permissoes: { "mod.banir": 2 } });
  assert.equal(sanearConfig({ visual: false }).visual, false);
  assert.equal(sanearConfig({ maxAuditoria: 1 }).maxAuditoria, 20);
  assert.equal(sanearConfig(42).maxAuditoria, 150);
  assert.equal(gravarConfig(kv, c), true);
  assert.deepEqual(lerConfig(kv), c);
});

test("auditoria: mais nova primeiro, paginação, máximo e limpeza de campos", () => {
  const kv = new MemoriaKV();
  for (let i = 1; i <= 12; i++) aud.registrar(kv, { t: i, ator: "Ana", aid: "1", acao: "mod.banir", alvo: `Jogador${i}`, det: "§cmotivo\nlongo" }, 10);
  assert.equal(aud.total(kv), 10);
  const p0 = aud.listar(kv, 0, 4);
  assert.equal(p0.total, 10);
  assert.equal(p0.paginas, 3);
  assert.equal(p0.itens[0]?.alvo, "Jogador12");
  assert.equal(p0.itens[0]?.det, "motivo longo");
  assert.equal(aud.listar(kv, 2, 4).itens.length, 2);
  assert.equal(aud.listar(kv, 99, 4).itens.length, 2); // página fora do fim vira a última
});

test("auditoria: nunca passa do tamanho do armazenamento", () => {
  const kv = new MemoriaKV();
  for (let i = 0; i < 500; i++) aud.registrar(kv, { t: i, ator: "A".repeat(40), aid: "9".repeat(50), acao: "x".repeat(60), alvo: "B".repeat(50), det: "d".repeat(200) }, 300);
  assert.ok((kv.get("bp:a") ?? "").length <= LIMITE_VALOR);
  assert.ok(aud.total(kv) > 50);
});

test("banimentos: banir, consultar, expirar e desbanir", () => {
  const kv = new MemoriaKV();
  assert.equal(bans.banir(kv, { id: "../../x", nome: "x", motivo: "m", por: "p", quando: 1, ate: 0 }), false); // ID inválido
  assert.equal(bans.banir(kv, { id: "1001", nome: "Zé", motivo: "", por: "Ana", quando: 100, ate: 0 }), true);
  assert.equal(bans.consultar(kv, "1001", 200)?.motivo, "Sem motivo informado");
  assert.equal(bans.banir(kv, { id: "1002", nome: "Bia", motivo: "spam", por: "Ana", quando: 150, ate: 500 }), true);
  assert.equal(bans.consultar(kv, "1002", 499)?.nome, "Bia");
  assert.equal(bans.consultar(kv, "1002", 500), undefined); // venceu
  assert.equal(kv.get("bp:b:1002"), undefined); // e foi limpo
  assert.deepEqual(bans.listarAtivos(kv, 600).map((b) => b.id), ["1001"]);
  assert.equal(bans.desbanir(kv, "1001"), true);
  assert.equal(bans.desbanir(kv, "1001"), false);
  assert.equal(bans.consultar(kv, "1001", 600), undefined);
});

test("historico: guarda, limita a 40 e conta por tipo", () => {
  const kv = new MemoriaKV();
  for (let i = 0; i < 50; i++) hist.adicionar(kv, "7", { t: i, tipo: i % 2 ? "advertencia" : "expulsao", motivo: `m${i}`, por: "Ana" });
  const l = hist.listar(kv, "7");
  assert.equal(l.length, 40);
  assert.equal(l[0]?.motivo, "m49");
  assert.equal(hist.contar(kv, "7", "advertencia"), 20);
  assert.equal(hist.adicionar(kv, "../x", { t: 1, tipo: "banimento", motivo: "", por: "" }), false);
  assert.deepEqual(hist.listar(kv, "999"), []);
});

test("jogadores: ficha, tempo, mortes, busca sem acento e equipe", () => {
  const kv = new MemoriaKV();
  jog.registrarEntrada(kv, "1", "Ágata_Dev", 1000, 0);
  jog.registrarEntrada(kv, "2", "agatinha", 2000, 2);
  jog.registrarEntrada(kv, "3", "Bruno", 3000, 4);
  jog.registrarEntrada(kv, "1", "Ágata_Dev", 5000, 0);
  jog.somarTempo(kv, "1", 3600);
  jog.registrarMorte(kv, "1");
  const f = jog.obter(kv, "1");
  assert.equal(f?.entradas, 2);
  assert.equal(f?.primeira, 1000);
  assert.equal(f?.ultima, 5000);
  assert.equal(f?.tempo, 3600);
  assert.equal(f?.mortes, 1);
  assert.deepEqual(jog.buscar(kv, "agat", 10).map((x) => x.id), ["1", "2"]); // os dois começam com "agat": o visto por último vem primeiro
  assert.equal(jog.buscar(kv, "AGAT", 10).length, 2);
  assert.equal(jog.buscar(kv, "bru", 10)[0]?.nome, "Bruno");
  assert.equal(jog.buscar(kv, "", 10).length, 0);
  assert.equal(jog.buscar(kv, "agat", 1).length, 1);
  assert.deepEqual(jog.equipe(kv).map((x) => x.nome), ["Bruno", "agatinha"]);
  jog.atualizarNivel(kv, "2", 0);
  assert.deepEqual(jog.equipe(kv).map((x) => x.nome), ["Bruno"]);
  assert.equal(jog.registrarEntrada(kv, "../x", "x", 1, 0), undefined);
});

test("warps: validação, duplicata e remoção", () => {
  const kv = new MemoriaKV();
  assert.deepEqual(warps.criar(kv, "Spawn", 10.7, 64, -3.2, "overworld"), { ok: true });
  assert.equal(warps.listar(kv)[0]?.x, 10.5);
  assert.equal(warps.listar(kv)[0]?.z, -3.5);
  const dup = warps.criar(kv, "spawn", 0, 0, 0, "overworld");
  assert.equal(dup.ok, false);
  assert.equal(warps.criar(kv, "a", 0, 0, 0, "overworld").ok, false); // curto
  assert.equal(warps.criar(kv, "§cInvasor!!", 0, 0, 0, "overworld").ok, false); // caractere inválido
  assert.equal(warps.criar(kv, "Mina de Ferro", 1, 2, 3, "nether").ok, true);
  assert.equal(warps.criar(kv, "Longe", Number.NaN, 0, 0, "overworld").ok, false);
  assert.deepEqual(warps.listar(kv).map((w) => w.nome), ["Mina de Ferro", "Spawn"]);
  assert.equal(warps.remover(kv, "Spawn"), true);
  assert.equal(warps.remover(kv, "Spawn"), false);
  assert.equal(warps.dimensaoDeId("minecraft:the_nether"), "nether");
  assert.equal(warps.dimensaoDeId("minecraft:overworld"), "overworld");
  assert.equal(warps.dimensaoDeId("minecraft:custom"), undefined);
});

test("warps: respeita o limite", () => {
  const kv = new MemoriaKV();
  for (let i = 0; i < warps.MAXIMO_WARPS; i++) assert.equal(warps.criar(kv, `Warp ${i}`, i, 0, 0, "overworld").ok, true);
  assert.equal(warps.criar(kv, "Uma a mais", 0, 0, 0, "overworld").ok, false);
});

test("sessões: guarda as mais recentes e o recorde só sobe", async () => {
  const s = await import("../products/bedpanel/src/nucleo/sessoes.ts");
  const kv = new MemoriaKV();
  for (let i = 0; i < s.MAX_SESSOES + 10; i++) s.registrar(kv, { t: i, id: "1", nome: `J${i}`, tipo: i % 2 ? "saiu" : "entrou" });
  const r = s.recentes(kv, 5);
  assert.equal(r.length, 5);
  assert.equal(r[0]?.nome, `J${s.MAX_SESSOES + 9}`);
  assert.equal(s.recentes(kv, 1000).length, s.MAX_SESSOES);
  assert.equal(s.atualizarRecorde(kv, 3, 100), true);
  assert.equal(s.atualizarRecorde(kv, 2, 200), false);
  assert.deepEqual(s.recorde(kv), { pico: 3, em: 100 });
});

test("denúncias: regras de abuso, encerramento e limite", async () => {
  const d = await import("../products/bedpanel/src/nucleo/denuncias.ts");
  const kv = new MemoriaKV();
  const base = { t: 1000, aid: "10", autor: "Ana", did: "20", alvo: "Beto", motivo: "xingou no chat" };
  assert.equal(d.criar(kv, { ...base, did: "10" }).ok, false, "não denuncia a si mesmo");
  assert.equal(d.criar(kv, { ...base, motivo: "ab" }).ok, false, "motivo curto");
  const a = d.criar(kv, base);
  assert.equal(a.ok, true);
  assert.equal(d.criar(kv, { ...base, t: 2000 }).ok, false, "mesmo alvo em menos de 10 min");
  assert.equal(d.criar(kv, { ...base, t: 1000 + d.INTERVALO_MESMO_ALVO + 1 }).ok, true, "depois do intervalo pode");
  assert.equal(d.criar(kv, { ...base, did: "21", t: 5_000_000 }).ok, true);
  assert.equal(d.criar(kv, { ...base, did: "22", t: 6_000_000 }).ok, false, "limite de abertas por autor");
  assert.equal(d.contarAbertas(kv), 3);
  assert.equal(d.encerrar(kv, 1, "resolvida", "Staff", 9)?.estado, "resolvida");
  assert.equal(d.encerrar(kv, 1, "rejeitada", "Staff", 10), undefined, "já encerrada");
  assert.equal(d.contarAbertas(kv), 2);
  assert.equal(d.listar(kv, "resolvida").length, 1);
});

test("ranks: exemplos, criar, editar, nome repetido, ordem e rank padrão", async () => {
  const r = await import("../products/bedpanel/src/nucleo/ranks.ts");
  const g = await import("../products/bedpanel/src/nucleo/glyphs.ts");
  const kv = new MemoriaKV();
  assert.deepEqual(r.listar(kv).map((x) => x.id).slice(0, 2), ["dono", "ceo"]);
  assert.equal(r.listar(kv).at(-1)?.id, r.ID_PADRAO);
  const novo = r.criar(kv, { nome: "Super VIP", cor: "d", glyph: g.GLYPHS.indexOf("vipmais"), prefixo: "[SV]" });
  assert.ok(novo.ok);
  assert.equal(r.listar(kv).at(-1)?.id, r.ID_PADRAO, "novo entra antes do padrão");
  assert.equal(r.criar(kv, { nome: "super vip", cor: "d", glyph: null, prefixo: "" }).ok, false, "nome repetido (sem acento/maiúscula)");
  assert.equal(r.criar(kv, { nome: "x", cor: "d", glyph: null, prefixo: "" }).ok, false, "nome curto");
  assert.equal(r.criar(kv, { nome: "Teste", cor: "z", glyph: null, prefixo: "" }).ok, false, "cor inválida");
  assert.equal(r.criar(kv, { nome: "Teste", cor: "a", glyph: 99, prefixo: "" }).ok, false, "glyph inválido");
  assert.equal(r.criar(kv, { nome: "§cHack\nNome", cor: "a", glyph: null, prefixo: "§k[X]" }).ok && r.obter(kv, "hack-nome")?.prefixo, "[X]", "texto é limpo");
  const id = novo.ok ? novo.valor.id : "";
  assert.ok(r.editar(kv, id, { nome: "Super VIP", cor: "b", glyph: null, prefixo: "" }).ok);
  assert.equal(r.obter(kv, id)?.cor, "b");
  assert.ok(r.mover(kv, id, -1).ok);
  assert.equal(r.mover(kv, r.ID_PADRAO, -1).ok, false, "padrão não se move");
  assert.equal(r.mover(kv, "dono", -1).ok, false, "o primeiro não sobe");
});

test("ranks: atribuir, apagar volta ao padrão, contagem, duplicar e limites", async () => {
  const r = await import("../products/bedpanel/src/nucleo/ranks.ts");
  const kv = new MemoriaKV();
  assert.equal(r.rankDe(kv, "10").id, r.ID_PADRAO);
  assert.ok(r.atribuir(kv, "10", "vip").ok);
  assert.ok(r.atribuir(kv, "11", "vip").ok);
  assert.equal(r.rankDe(kv, "10").id, "vip");
  assert.deepEqual(r.contagens(kv), { vip: 2 });
  assert.equal(r.atribuir(kv, "10", "naoexiste").ok, false);
  assert.equal(r.atribuir(kv, "../x", "vip").ok, false, "id de jogador inválido");
  assert.equal(r.excluir(kv, r.ID_PADRAO).ok, false, "padrão não se apaga");
  assert.ok(r.excluir(kv, "vip").ok);
  assert.equal(r.rankDe(kv, "10").id, r.ID_PADRAO, "quem tinha o rank apagado volta ao padrão");
  assert.deepEqual(r.contagens(kv), {});
  const d = r.duplicar(kv, "moderador");
  assert.ok(d.ok && d.valor.nome === "Moderador 2");
  let i = 0;
  while (r.criar(kv, { nome: `Rank ${i}`, cor: "a", glyph: null, prefixo: "" }).ok) i++;
  assert.equal(r.listar(kv).length, r.MAX_RANKS, "respeita o limite");
});

test("ranks: placa de nome, etiqueta e tabela pública", async () => {
  const r = await import("../products/bedpanel/src/nucleo/ranks.ts");
  const g = await import("../products/bedpanel/src/nucleo/glyphs.ts");
  const kv = new MemoriaKV();
  const dono = r.obter(kv, "dono");
  assert.ok(dono);
  const com = r.nomeNaPlaca(dono, "Ana", true);
  assert.ok(com.includes(g.caractereDoGlyph(dono.glyph)) && com.includes("§6Ana"));
  assert.ok(!r.nomeNaPlaca(dono, "Ana", false).includes(""), "sem glyph quando desligado");
  const membro = r.rankDe(kv, "9");
  assert.equal(membro.nome, "Membro", "o rank que todo mundo tem se chama Membro");
  assert.equal(r.nomeNaPlaca(membro, "Beto", true), `§f${g.caractereDoGlyph(membro.glyph)}§r §9Beto§r`, "Membro: espada azul e nome azul");
  assert.ok(g.caractereDoGlyph(membro.glyph) !== "", "Membro tem símbolo");
  const t = r.tabelaPublica(kv);
  assert.equal(t.padrao, r.ID_PADRAO);
  assert.ok(t.ranks.every((x) => typeof x.glyph === "string"));
  assert.equal(g.caractereDoGlyph(-1), "");
  assert.equal(g.caractereDoGlyph(g.GLYPHS.length), "");
});

test("ranks: dados corrompidos viram os exemplos sem quebrar", async () => {
  const r = await import("../products/bedpanel/src/nucleo/ranks.ts");
  const kv = new MemoriaKV();
  kv.set("bp:rk", "{isso não é json");
  assert.equal(r.listar(kv).length, r.ranksIniciais().length);
  kv.set("bp:rk", JSON.stringify({ v: 1, d: [{ id: "ok", nome: "Ok", cor: "a", glyph: null, prefixo: "" }, { id: "../ruim", nome: "x", cor: "a", glyph: null, prefixo: "" }, 7] }));
  assert.deepEqual(r.listar(kv).map((x) => x.id), ["ok", r.ID_PADRAO], "descarta o inválido e garante o padrão");
});
