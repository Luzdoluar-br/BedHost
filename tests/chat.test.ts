import assert from "node:assert/strict";
import { test } from "node:test";
import { AntiSpam } from "../products/bedchat/src/nucleo/antispam.ts";
import { analisarCanal, comMarca } from "../products/bedchat/src/nucleo/canais.ts";
import { processar, linhaPrivada, type Entrada, type Remetente } from "../products/bedchat/src/nucleo/chat.ts";
import { configPadrao, formatoValido, sanearConfig } from "../products/bedchat/src/nucleo/config.ts";
import { censurar, formaCanonica } from "../products/bedchat/src/nucleo/filtro.ts";
import { destacarMencoes, encontrarMencoes, escolherFormato, limparMensagem, nomeDoMundo, renderizar } from "../products/bedchat/src/nucleo/formato.ts";
import { acrescentar, limparVencidos, MAX_HISTORICO, sanearMapa, silenciar, silencioDe } from "../products/bedchat/src/nucleo/silencio.ts";

const T = Date.UTC(2026, 11, 10, 15, 0, 0);
const vip = { id: "vip", nome: "VIP", cor: "e", glyph: "", prefixo: "" };
const ana: Remetente = { id: "1", nome: "Ana", rank: vip, staff: false, mundo: "Overworld", cla: { tag: "LOB", cor: "6", nome: "Lobos" } };
const entrada = (mensagem: string, r: Remetente = ana, agora = T, nomes: string[] = ["Ana", "Beto"]): Entrada => ({ remetente: r, mensagem, agora, hora: "12:00", nomesOnline: nomes });

test("config: padrão válido e saneamento de lixo", () => {
  const p = configPadrao();
  assert.ok(formatoValido(p.formato));
  assert.deepEqual(sanearConfig(undefined), p);
  const c = sanearConfig({
    ativo: "sim",
    formato: "sem variável nenhuma",
    formatosPorRank: { vip: "{glyph} {player}: {message}", "Rank Ruim": "{message}", sem: "nada" },
    formatosPorJogador: { Ana: "{player} diz {message}" },
    canais: { raioLocal: 99999, local: false },
    filtro: { ativo: true, palavras: ["Ab", "x", 7, "palavra"], acao: "bloquear" },
    antispam: { maxMensagens: 1, janelaSeg: 9999 },
    lentoSeg: -5,
  });
  assert.equal(c.ativo, true, "tipo errado vira o padrão");
  assert.equal(c.formato, p.formato, "formato sem {message} é recusado");
  assert.deepEqual(Object.keys(c.formatosPorRank), ["vip"]);
  assert.deepEqual(Object.keys(c.formatosPorJogador), ["ana"], "nome do jogador em minúsculas");
  assert.equal(c.canais.raioLocal, 512);
  assert.equal(c.canais.local, false);
  assert.deepEqual(c.filtro.palavras, ["ab", "palavra"]);
  assert.equal(c.filtro.acao, "bloquear");
  assert.equal(c.antispam.maxMensagens, 2);
  assert.equal(c.antispam.janelaSeg, 120);
  assert.equal(c.lentoSeg, 0);
});

test("formato: variáveis, ordem de escolha e valores não são reinterpretados", () => {
  const cfg = sanearConfig({ formato: "{player}: {message}", formatosPorRank: { vip: "{glyph} {player} » {message}" }, formatosPorJogador: { beto: "Beto disse {message}" } });
  assert.equal(escolherFormato(cfg, "Ana", undefined), "{player}: {message}");
  assert.equal(escolherFormato(cfg, "Ana", "vip"), "{glyph} {player} » {message}");
  assert.equal(escolherFormato(cfg, "BETO", "vip"), "Beto disse {message}", "jogador vence rank");
  const d = { jogador: "Ana", rank: vip, cla: ana.cla, mundo: "Overworld", hora: "12:00", mensagem: "oi" };
  assert.equal(renderizar("{glyph} {player} » {message}", d), `§f${vip.glyph}§r Ana » oi`, "o símbolo vai em branco para manter as cores do desenho");
  assert.equal(renderizar("{clan} {player} {rank} {world} {time}", d), "§6[LOB]§r Ana VIP Overworld 12:00");
  assert.equal(renderizar("{rankcolor}{player}§r {desconhecida}{message}", d), "§eAna§r oi", "variável desconhecida some");
  assert.equal(renderizar("{clan} {player} » {message}", { ...d, cla: undefined }), "Ana » oi", "variável vazia não deixa espaço duplo");
  // um nome malicioso não vira outra variável nem injeta cor
  const m = renderizar("{player} » {message}", { ...d, jogador: "§c{message}", mensagem: "texto" });
  assert.equal(m, "message » texto", "cor e chaves saem do nome: ele não vira a variável {message}");
  assert.equal(limparMensagem("§4Oi\n§lmundo"), "Oi mundo", "sem códigos de cor nem quebra de linha");
  assert.equal(nomeDoMundo("minecraft:the_end"), "End");
});

test("menções: acha, ignora parte de outro nome e destaca", () => {
  assert.deepEqual(encontrarMencoes("oi @beto e @ANA!", ["Ana", "Beto", "Caio"]), ["Ana", "Beto"]);
  assert.deepEqual(encontrarMencoes("oi @Betonildo", ["Beto"]), [], "@Betonildo não é @Beto");
  assert.deepEqual(encontrarMencoes("sem arroba Beto", ["Beto"]), []);
  assert.equal(destacarMencoes("oi @beto, tudo bem?", ["Beto"]), "oi §e@beto§r, tudo bem?");
  assert.equal(destacarMencoes("oi @Betonildo", ["Beto"]), "oi @Betonildo");
});

test("filtro: ignora acento, repetição e trocas; só palavra inteira", () => {
  assert.equal(formaCanonica("Pu7@"), "puta");
  assert.equal(formaCanonica("buuurro"), "buro");
  const r = censurar("Você é um BURRO, seu b.u.r.r.o e burrinho", ["burro"]);
  assert.equal(r.achadas, 1, "burrinho e b.u.r.r.o não são a palavra inteira");
  assert.ok(r.texto.includes("*****,"));
  assert.equal(censurar("açaí é bom", ["acai"]).achadas, 1, "acento ignorado");
  assert.equal(censurar("tudo certo", []).achadas, 0);
  assert.equal(censurar("a b", ["a"]).achadas, 0, "palavra de 1 letra nunca é filtrada");
});

test("canais: prefixos, canal desligado e marca", () => {
  const cfg = configPadrao();
  assert.deepEqual(analisarCanal("oi gente", cfg), { canal: "global", texto: "oi gente", ligado: true });
  assert.deepEqual(analisarCanal("~tem alguém?", cfg), { canal: "local", texto: "tem alguém?", ligado: true });
  assert.equal(analisarCanal("$reunião", cfg).canal, "staff");
  assert.equal(analisarCanal("#oi clã", cfg).canal, "cla");
  assert.equal(analisarCanal("+vip aqui", cfg).canal, "vip");
  assert.equal(analisarCanal("?como faço", cfg).canal, "ajuda");
  assert.equal(analisarCanal("*aviso", cfg).canal, "anuncios");
  assert.equal(analisarCanal("!oi", cfg).canal, "global");
  const desligado = sanearConfig({ canais: { local: false } });
  assert.equal(analisarCanal("~oi", desligado).ligado, false);
  assert.equal(comMarca("global", "x"), "x");
  assert.equal(comMarca("local", "x"), "§8[§bLocal§8]§r x");
});

test("anti-spam: taxa, repetição, maiúsculas, modo lento e isenção da equipe", () => {
  const cfg = sanearConfig({ antispam: { maxMensagens: 3, janelaSeg: 10 } });
  const a = new AntiSpam();
  for (let i = 0; i < 3; i++) assert.ok(a.verificar("1", `mensagem ${i}`, T + i * 100, cfg, false).ok);
  assert.equal(a.verificar("1", "outra coisa", T + 500, cfg, false).ok, false, "4ª em 10 s");
  assert.ok(a.verificar("1", "outra coisa", T + 11_000, cfg, false).ok, "janela passou");
  const rep = a.verificar("1", "Outra   COISA", T + 12_000, cfg, false);
  assert.equal(rep.ok, false, "repetida (ignora caixa e acento)");
  const gritando = a.verificar("2", "OLA PESSOAL TUDO BEM COM VOCES", T, cfg, false);
  assert.deepEqual(gritando, { ok: true, texto: "ola pessoal tudo bem com voces" }, "excesso de maiúsculas vira minúscula");
  assert.deepEqual(a.verificar("2", "Oi", T + 100, cfg, false), { ok: true, texto: "Oi" });
  const lento = sanearConfig({ lentoSeg: 5 });
  const b = new AntiSpam();
  assert.ok(b.verificar("3", "oi", T, lento, false).ok);
  const espera = b.verificar("3", "oi de novo", T + 2000, lento, false);
  assert.ok(!espera.ok && espera.motivo.includes("3 s"));
  assert.ok(b.verificar("3", "oi de novo", T + 6000, lento, false).ok);
  for (let i = 0; i < 20; i++) assert.ok(b.verificar("4", `spam ${i}`, T, lento, true).ok, "equipe é isenta");
  b.esquecer("3");
  assert.ok(b.verificar("3", "volta", T + 6100, lento, false).ok);
});

test("silêncio: prazo, liberar, vencidos, saneamento e histórico", () => {
  let m = silenciar({}, "10", "Caio", 30, "Staff", T);
  assert.equal(silencioDe(m, "10", T + 29 * 60_000)?.por, "Staff");
  assert.equal(silencioDe(m, "10", T + 31 * 60_000), undefined, "venceu");
  assert.deepEqual(limparVencidos(m, T + 31 * 60_000), {});
  m = silenciar(m, "10", "Caio", 0, "Staff", T);
  assert.deepEqual(m, {}, "0 minutos libera");
  assert.deepEqual(silenciar({}, "../x", "x", 5, "s", T), {}, "id inválido");
  assert.deepEqual(sanearMapa({ "10": { nome: "A", ate: 5, por: "x" }, lixo: 1, "11": { nome: 4 } }), { "10": { nome: "A", ate: 5, por: "x" } });
  let h: ReturnType<typeof acrescentar> = [];
  for (let i = 0; i < MAX_HISTORICO + 20; i++) h = acrescentar(h, { t: i, jogador: "A", canal: "global", texto: `m${i}` });
  assert.equal(h.length, MAX_HISTORICO);
  assert.equal(h[0]?.texto, "m20", "guarda as mais novas");
});

test("chat: fluxo completo (formato, canal, menção, discord)", () => {
  const cfg = sanearConfig({ formato: "{clan} {glyph} {player} » {message}" });
  const anti = new AntiSpam();
  const r = processar(entrada("oi @Beto, tudo bem?"), cfg, anti, {});
  assert.ok(r.acao === "enviar");
  if (r.acao === "enviar") {
    assert.equal(r.canal, "global");
    assert.equal(r.linha, `§6[LOB]§r §f${vip.glyph}§r Ana » oi §e@Beto§r, tudo bem?`);
    assert.deepEqual(r.mencionados, ["Beto"]);
    assert.equal(r.discord, true);
    assert.equal(r.texto, "oi @Beto, tudo bem?", "o texto do Discord não leva cor");
  }
  const loc = processar(entrada("~alguém perto?"), cfg, anti, {});
  assert.ok(loc.acao === "enviar" && loc.canal === "local" && loc.discord === false && loc.linha.startsWith("§8[§bLocal§8]§r "));
  assert.ok(processar(entrada("#oi clã"), cfg, anti, {}).acao === "enviar");
  const semCla = processar(entrada("#oi", { ...ana, cla: undefined }), cfg, new AntiSpam(), {});
  assert.deepEqual(semCla, { acao: "bloquear", aviso: "§cVocê não está em um clã." });
  assert.equal(processar(entrada("*aviso geral"), cfg, new AntiSpam(), {}).acao, "bloquear", "anúncio é só da equipe");
  const anuncio = processar(entrada("*Reinício em 5 min", { ...ana, staff: true }), cfg, new AntiSpam(), {});
  assert.ok(anuncio.acao === "enviar" && anuncio.linha === "§d[Anúncio]§r Reinício em 5 min");
  assert.equal(processar(entrada("~"), cfg, new AntiSpam(), {}).acao, "bloquear", "só o prefixo");
  assert.equal(processar(entrada("~oi"), sanearConfig({ canais: { local: false } }), new AntiSpam(), {}).acao, "bloquear", "canal desligado");
  assert.equal(processar(entrada("oi"), sanearConfig({ discord: false }), new AntiSpam(), {}).acao === "enviar", true);
});

test("chat: silenciado não fala, filtro censura ou bloqueia, texto sem código de cor", () => {
  const cfg = sanearConfig({ filtro: { ativo: true, palavras: ["feio"], acao: "censurar" } });
  const mudo = silenciar({}, "1", "Ana", 10, "Staff", T);
  const r = processar(entrada("oi"), cfg, new AntiSpam(), mudo);
  assert.ok(r.acao === "bloquear" && r.aviso.includes("silenciado"));
  assert.ok(processar(entrada("oi"), cfg, new AntiSpam(), mudo, ).acao === "bloquear");
  assert.equal(processar(entrada("oi", ana, T + 11 * 60_000), cfg, new AntiSpam(), mudo).acao, "enviar", "depois do prazo volta a falar");
  const c = processar(entrada("você é FEIO"), cfg, new AntiSpam(), {});
  assert.ok(c.acao === "enviar" && c.linha.endsWith("você é ****") && c.texto === "você é ****");
  const b = processar(entrada("você é feio"), sanearConfig({ filtro: { ativo: true, palavras: ["feio"], acao: "bloquear" } }), new AntiSpam(), {});
  assert.equal(b.acao, "bloquear");
  const staff = processar(entrada("feio", { ...ana, staff: true }), cfg, new AntiSpam(), {});
  assert.ok(staff.acao === "enviar" && staff.texto === "feio", "equipe não é filtrada");
  const cor = processar(entrada("§4§lGRITO§r de cor"), cfg, new AntiSpam(), {});
  assert.ok(cor.acao === "enviar" && !cor.texto.includes("§"), "o jogador não injeta cor");
  assert.ok(cor.acao === "enviar" && !cor.linha.replace("§e", "").replace(/§[0-9a-fk-or]/g, "").includes("§"));
  assert.equal(linhaPrivada("Ana", "Beto", "oi"), "§8[§dPrivado§8]§r §fAna §8→ §fBeto§8:§r oi");
});
