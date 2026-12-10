import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { lerManifesto } from "../packages/contracts/src/index.ts";
import { Deduplicador, FilaSaida, caminhoValido, interpretarFalha, itemDeEvento, validarPendentes } from "../products/bedbridge/src/nucleo/ponte.ts";
import { AdaptadorFalso, limparParaDiscord } from "../services/bedbridge/src/discord.ts";
import { Filas, assinar, assinaturaValida, autenticado, lerPagamento, type Config } from "../services/bedbridge/src/nucleo.ts";
import { criarServidor } from "../services/bedbridge/src/servidor.ts";

// ------------------------------------------------------------------ pack
test("ponte: só as rotas conhecidas são chamadas", () => {
  assert.ok(caminhoValido("/mc/saude"));
  assert.ok(caminhoValido("/mc/ack"));
  assert.equal(caminhoValido("/mc/../etc/passwd"), false);
  assert.equal(caminhoValido("/qualquer"), false);
});

test("ponte: fila de saída respeita o limite e devolve sem perder a ordem", () => {
  const f = new FilaSaida(3);
  for (let i = 0; i < 5; i++) f.empurrar({ tipo: "chat", texto: `m${i}`, t: i });
  assert.equal(f.tamanho, 3);
  assert.equal(f.descartados, 2, "descarta os mais antigos");
  const lote = f.tirar(2);
  assert.deepEqual(lote.map((x) => x.texto), ["m2", "m3"]);
  f.devolver(lote);
  assert.deepEqual(f.tirar(10).map((x) => x.texto), ["m2", "m3", "m4"]);
  const g = new FilaSaida();
  g.empurrar({ tipo: "chat", jogador: "§cAna", texto: "§4oi\nmundo", t: 1 });
  assert.deepEqual(g.tirar(1)[0]?.texto, "oi mundo", "texto limpo de cor e quebra de linha");
});

test("ponte: itemDeEvento valida o tipo e recusa lixo", () => {
  assert.equal(itemDeEvento("chat", "não é json", 1), undefined);
  assert.equal(itemDeEvento("chat", JSON.stringify({ texto: "  " }), 1), undefined);
  assert.equal(itemDeEvento("evento", JSON.stringify({ tipo: "hack", texto: "x" }), 1)?.tipo, "evento", "tipo desconhecido vira o padrão");
  assert.equal(itemDeEvento("evento", JSON.stringify({ tipo: "morte", texto: "Ana morreu" }), 1)?.tipo, "morte");
});

test("ponte: validarPendentes ignora itens ruins e aceita os bons", () => {
  assert.equal(validarPendentes("lixo"), undefined);
  const r = validarPendentes(
    JSON.stringify({
      discord: true,
      mensagens: [{ id: "d1", autor: "Zé", texto: "oi" }, { id: "../x", autor: "a", texto: "b" }, { id: "d2", autor: "", texto: "x" }],
      entregas: [{ id: "pg-1", jogador: "Ana", produto: "vip-30-dias" }, { id: "pg 2", jogador: "Ana", produto: "x" }],
    }),
  );
  assert.deepEqual(r, { discord: true, mensagens: [{ id: "d1", autor: "Zé", texto: "oi" }], entregas: [{ id: "pg-1", jogador: "Ana", produto: "vip-30-dias" }] });
  assert.deepEqual(validarPendentes("{}"), { mensagens: [], entregas: [], discord: false });
});

test("ponte: deduplicador e mensagens de falha", () => {
  const d = new Deduplicador(2);
  assert.ok(d.novo("a"));
  assert.equal(d.novo("a"), false);
  assert.ok(d.novo("b"));
  assert.ok(d.novo("c"));
  assert.ok(d.novo("a"), "depois do limite o mais antigo é esquecido");
  assert.match(interpretarFalha(401), /token/);
  assert.match(interpretarFalha(0), /Sem conexão/);
  assert.match(interpretarFalha(0, "sem_configuracao"), /bridge_url/);
  assert.match(interpretarFalha(0, "rede_ausente"), /BedNet/);
  assert.match(interpretarFalha(500), /500/);
});

// ------------------------------------------------------------------ manifestos
test("manifestos: BedPanel, BedChat, BedBridge e BedNet anunciam capacidades válidas", () => {
  const ler = (arq: string, nome: string): string => {
    const t = readFileSync(arq, "utf8");
    const m = new RegExp(`${nome}[^\\[]*\\[([^\\]]*)\\]`).exec(t);
    assert.ok(m, `${nome} não achado em ${arq}`);
    return `[${m[1]}]`;
  };
  const casos: [string, string, string][] = [
    ["products/bedpanel/src/jogo/contexto.ts", "bedpanel", "BedPanel"],
    ["products/bedchat/src/main.ts", "bedchat", "BedChat"],
    ["products/bedbridge/src/main.ts", "bedbridge", "BedBridge"],
    ["products/bednet/src/main.ts", "bednet", "BedNet"],
  ];
  for (const [arq, id, nome] of casos) {
    const caps = JSON.parse(ler(arq, "capacidades"));
    const opc = JSON.parse(ler(arq, "integracoesOpcionais"));
    const m = lerManifesto(JSON.stringify({ id, nome, versao: "2.0.0", contrato: 1, capacidades: caps, integracoesOpcionais: opc }));
    assert.ok(m, `manifesto de ${nome} seria recusado (capacidades ${caps.join(", ")})`);
  }
});

// ------------------------------------------------------------------ serviço
const cfg: Config = { porta: 0, tokenMc: "token-de-teste-bem-longo-123456", segredoPagamento: "segredo", produtos: { "vip-30d": "vip-30-dias" }, tolerancia: 600 };

test("serviço: autenticação e assinatura", () => {
  assert.ok(autenticado("Bearer token-de-teste-bem-longo-123456", cfg.tokenMc));
  assert.equal(autenticado("Bearer errado", cfg.tokenMc), false);
  assert.equal(autenticado(undefined, cfg.tokenMc), false);
  assert.equal(autenticado("Bearer x", ""), false, "sem token configurado nada passa");
  const corpo = '{"a":1}';
  assert.ok(assinaturaValida("s", corpo, assinar("s", corpo)));
  assert.ok(assinaturaValida("s", corpo, `sha256=${assinar("s", corpo)}`));
  assert.equal(assinaturaValida("s", corpo, assinar("outro", corpo)), false);
  assert.equal(assinaturaValida("s", `${corpo} `, assinar("s", corpo)), false, "corpo adulterado");
  assert.equal(assinaturaValida("", corpo, assinar("", corpo)), false, "segredo vazio nunca valida");
});

test("serviço: lerPagamento valida status, sku, prazo e formato", () => {
  const agora = 1_000_000;
  const base = { id: "pg-1", jogador: "Ana", sku: "vip-30d", status: "pago", criadoEm: agora };
  assert.deepEqual(lerPagamento(JSON.stringify(base), cfg, agora), { ok: true, pagamento: { id: "pg-1", jogador: "Ana", produto: "vip-30-dias" } });
  const motivo = (o: object): string => {
    const r = lerPagamento(JSON.stringify({ ...base, ...o }), cfg, agora);
    return r.ok ? "ok" : r.motivo;
  };
  assert.equal(motivo({ status: "pendente" }), "nao_pago");
  assert.equal(motivo({ sku: "outro" }), "sku_desconhecido");
  assert.equal(motivo({ id: "../x" }), "id_invalido");
  assert.equal(motivo({ jogador: "<script>" }), "jogador_invalido");
  assert.equal(motivo({ criadoEm: agora - 3_600_000 }), "fora_do_prazo");
  assert.equal(lerPagamento("lixo", cfg, agora).ok, false);
});

test("serviço: filas (ack, mensagens do Discord, pagamento não duplica)", () => {
  const f = new Filas(2);
  f.empurrarMensagem("Zé", "um");
  f.empurrarMensagem("Zé", "dois");
  f.empurrarMensagem("Zé", "três");
  assert.deepEqual(f.pendentes().mensagens.map((m) => m.texto), ["dois", "três"], "limite descarta a mais antiga");
  assert.ok(f.empurrarEntrega({ id: "p1", jogador: "Ana", produto: "x" }));
  assert.equal(f.empurrarEntrega({ id: "p1", jogador: "Ana", produto: "x" }), false);
  const ids = [...f.pendentes().mensagens.map((m) => m.id), "p1"];
  assert.equal(f.ack(ids), 3);
  assert.deepEqual(f.pendentes(), { mensagens: [], entregas: [] });
  assert.equal(f.empurrarEntrega({ id: "p1", jogador: "Ana", produto: "x" }), false, "continua lembrando depois do ack (webhook reenviado)");
});

test("discord: limparParaDiscord tira menções em massa e convites", () => {
  assert.ok(!limparParaDiscord("oi @everyone").includes("@everyone"));
  assert.ok(!limparParaDiscord("oi @here").match(/@here/));
  assert.equal(limparParaDiscord("fala <@123456>"), "fala [menção]");
  assert.ok(limparParaDiscord("entra discord.gg/abc").includes("[convite removido]"));
});

test("serviço HTTP: do pack ao Discord, do Discord ao pack e pagamento de ponta a ponta", async () => {
  const discord = new AdaptadorFalso();
  const filas = new Filas();
  const agora = 5_000_000;
  const servidor = criarServidor({ config: cfg, discord, filas, agora: () => agora });
  await new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  const auth = { Authorization: `Bearer ${cfg.tokenMc}`, "Content-Type": "application/json" };
  try {
    assert.equal((await fetch(`${base}/mc/saude`)).status, 401, "sem token");
    assert.equal((await fetch(`${base}/mc/saude`, { headers: { Authorization: "Bearer errado" } })).status, 401);
    const saude = await fetch(`${base}/mc/saude`, { headers: auth });
    assert.deepEqual(await saude.json(), { ok: true, discord: true });
    assert.equal((await fetch(`${base}/outra-rota`)).status, 404);

    // jogo -> Discord
    const ev = await fetch(`${base}/mc/eventos`, { method: "POST", headers: auth, body: JSON.stringify({ itens: [{ tipo: "chat", jogador: "Ana", texto: "oi @everyone" }, { tipo: "entrou", texto: "Beto entrou." }, { tipo: 3 }] }) });
    assert.deepEqual(await ev.json(), { enviados: 2 });
    assert.deepEqual(discord.enviadas.map((e) => e.tipo), ["chat", "entrou"]);
    assert.ok(!discord.enviadas[0]?.texto.includes("@everyone"));
    assert.equal((await fetch(`${base}/mc/eventos`, { method: "POST", headers: auth, body: "{lixo" })).status, 400);

    // Discord -> jogo
    discord.simularMensagem("Zé", "e aí pessoal");
    const pend = (await (await fetch(`${base}/mc/pendentes`, { headers: auth })).json()) as { mensagens: { id: string; autor: string; texto: string }[]; entregas: unknown[]; discord: boolean };
    assert.equal(pend.mensagens.length, 1);
    assert.equal(pend.mensagens[0]?.autor, "Zé");

    // pagamento: assinatura errada, certa, e repetido
    const corpo = JSON.stringify({ id: "pg-9", jogador: "Ana", sku: "vip-30d", status: "pago", criadoEm: agora });
    assert.equal((await fetch(`${base}/webhook/pagamento`, { method: "POST", body: corpo, headers: { "X-Assinatura": "errada" } })).status, 401);
    const certo = await fetch(`${base}/webhook/pagamento`, { method: "POST", body: corpo, headers: { "X-Assinatura": assinar(cfg.segredoPagamento, corpo) } });
    assert.deepEqual(await certo.json(), { ok: true, repetido: false });
    const repetido = await fetch(`${base}/webhook/pagamento`, { method: "POST", body: corpo, headers: { "X-Assinatura": assinar(cfg.segredoPagamento, corpo) } });
    assert.deepEqual(await repetido.json(), { ok: true, repetido: true });
    const sku = JSON.stringify({ id: "pg-10", jogador: "Ana", sku: "desconhecido", status: "pago" });
    assert.equal((await fetch(`${base}/webhook/pagamento`, { method: "POST", body: sku, headers: { "X-Assinatura": assinar(cfg.segredoPagamento, sku) } })).status, 422);

    const pend2 = (await (await fetch(`${base}/mc/pendentes`, { headers: auth })).json()) as { mensagens: { id: string }[]; entregas: { id: string; produto: string }[] };
    assert.deepEqual(pend2.entregas.map((e) => [e.id, e.produto]), [["pg-9", "vip-30-dias"]]);
    const ack = await fetch(`${base}/mc/ack`, { method: "POST", headers: auth, body: JSON.stringify({ ids: [...pend2.mensagens.map((m) => m.id), "pg-9"] }) });
    assert.deepEqual(await ack.json(), { removidos: 2 });
    const vazio = (await (await fetch(`${base}/mc/pendentes`, { headers: auth })).json()) as { mensagens: unknown[]; entregas: unknown[] };
    assert.deepEqual([vazio.mensagens.length, vazio.entregas.length], [0, 0]);

    // corpo gigante é recusado
    const grande = await fetch(`${base}/mc/eventos`, { method: "POST", headers: auth, body: "x".repeat(70_000) }).catch(() => undefined);
    assert.ok(!grande || grande.status === 413, "corpo grande recusado");
  } finally {
    servidor.close();
    servidor.closeAllConnections();
  }
});
