import assert from "node:assert/strict";
import { test } from "node:test";
import { RegistroDeModulos, VERSAO_CONTRATO, contratoCompativel, lerManifesto } from "../packages/contracts/src/index.ts";

const bom = { id: "bedpanel", nome: "BedPanel", versao: "1.1.0", contrato: 1, capacidades: ["panel.administration"], integracoesOpcionais: ["ranks.identity"] };

test("contratos: manifesto válido é aceito", () => {
  assert.deepEqual(lerManifesto(JSON.stringify(bom)), bom);
});

test("contratos: manifestos inválidos são recusados", () => {
  const invalidos: unknown[] = [
    { ...bom, id: "Bad Id" },
    { ...bom, id: "x" },
    { ...bom, versao: "1.0" },
    { ...bom, contrato: "1" },
    { ...bom, nome: "" },
    { ...bom, capacidades: ["semponto"] },
    { ...bom, capacidades: "panel.x" },
    { ...bom, integracoesOpcionais: [1] },
    { ...bom, capacidades: Array.from({ length: 41 }, (_, i) => `a.b${i}`) },
    null,
    [],
    "texto",
  ];
  for (const i of invalidos) assert.equal(lerManifesto(JSON.stringify(i)), undefined, JSON.stringify(i));
  assert.equal(lerManifesto("{quebrado"), undefined);
  assert.equal(lerManifesto("x".repeat(5000)), undefined);
});

test("contratos: registro descobre capacidades e ignora contrato futuro", () => {
  const r = new RegistroDeModulos();
  assert.equal(r.temCapacidade("ranks.identity"), false); // ninguém instalado: tudo continua funcionando sozinho
  assert.equal(r.registrar(JSON.stringify({ ...bom, id: "bedranks", nome: "BedRanks", capacidades: ["ranks.identity"], integracoesOpcionais: [] })), true);
  assert.equal(r.registrar("lixo"), false);
  assert.equal(r.temCapacidade("ranks.identity"), true);
  assert.equal(r.registrar(JSON.stringify({ ...bom, id: "futuro", contrato: VERSAO_CONTRATO + 1, capacidades: ["x.y"] })), true);
  assert.equal(r.temCapacidade("x.y"), false);
  assert.equal(contratoCompativel(lerManifesto(JSON.stringify(bom))!), true);
  assert.deepEqual(r.listar().map((m) => m.id), ["bedranks", "futuro"]);
  r.registrar(JSON.stringify({ ...bom, id: "bedranks", versao: "2.0.0", capacidades: ["ranks.identity"], integracoesOpcionais: [] }));
  assert.equal(r.listar().find((m) => m.id === "bedranks")?.versao, "2.0.0"); // o mais recente vale
  r.limpar();
  assert.equal(r.listar().length, 0);
});
