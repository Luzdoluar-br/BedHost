// Confere o visual do BedPanel (JSON UI) sem precisar abrir o jogo. Não substitui olhar a tela no Minecraft, mas pega os erros comuns:
//  - JSON inválido;
//  - textura citada que não existe (ou nine-slice sem o arquivo .json ao lado);
//  - controle "@bedhost_menu.xxx" que não está definido;
//  - marcador do título diferente entre o script (ui.ts) e o JSON UI.
// Uso: node tools/verificar-ui.mjs   (o build chama sozinho)
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const rp = join(raiz, "products", "bedpanel", "rp");
const erros = [];
const lerJson = (caminho) => {
  try {
    return JSON.parse(readFileSync(caminho, "utf8").replace(/^﻿/, ""));
  } catch (e) {
    erros.push(`JSON inválido em ${caminho}: ${e.message}`);
    return undefined;
  }
};

const defs = lerJson(join(rp, "ui", "_ui_defs.json"));
const menu = lerJson(join(rp, "ui", "bedhost", "bedhost_menu.json"));
const form = lerJson(join(rp, "ui", "server_form.json"));
if (!defs || !menu || !form) {
  console.error(erros.join("\n"));
  process.exit(1);
}

for (const arq of defs.ui_defs ?? []) if (!existsSync(join(rp, arq))) erros.push(`_ui_defs cita um arquivo que não existe: ${arq}`);

// percorre tudo coletando texturas, referências e nomes definidos
const texturas = new Set();
const referencias = new Set();
const definidos = new Set();
const NS = menu.namespace;
function andar(no, nome) {
  if (Array.isArray(no)) {
    for (const x of no) {
      if (typeof x === "string" && x.startsWith("@")) referencias.add(x.slice(1)); // anims: ["@ns.anim"]
      else andar(x);
    }
    return;
  }
  if (typeof no !== "object" || no === null) return;
  for (const [k, v] of Object.entries(no)) {
    if (k === "texture" && typeof v === "string" && v.startsWith("textures/")) texturas.add(v);
    if (typeof k === "string" && k.includes("@")) {
      const [nomeLocal, ref] = k.split("@");
      if (nomeLocal) definidos.add(nomeLocal);
      referencias.add(ref);
    }
    if (typeof v === "string" && v.startsWith("@")) referencias.add(v.slice(1));
    if (k === "control_ids" && typeof v === "object") for (const r of Object.values(v)) if (typeof r === "string" && r.startsWith("@")) referencias.add(r.slice(1));
    andar(v);
  }
}
for (const [k, v] of Object.entries(menu)) {
  if (k === "namespace") continue;
  definidos.add(k.split("@")[0]);
  if (k.includes("@")) referencias.add(k.split("@")[1]);
  andar(v);
}
andar(form);

for (const ref of referencias) {
  if (ref.startsWith(`${NS}.`)) {
    const nome = ref.slice(NS.length + 1);
    if (!Object.keys(menu).some((k) => k.split("@")[0] === nome)) erros.push(`controle não definido: ${ref}`);
  }
}

const NINE_SLICE = ["painel", "cabecalho", "botao", "botao_hover", "botao_press"];
for (const t of texturas) {
  if (!existsSync(join(rp, `${t}.png`))) erros.push(`textura não existe: ${t}.png`);
  if (NINE_SLICE.some((n) => t.endsWith(`/${n}`)) && !existsSync(join(rp, `${t}.json`))) erros.push(`textura nine-slice sem .json: ${t}`);
}

// marcador do título igual no script e no JSON UI
const marca = /MARCA_VISUAL\s*=\s*"([^"]+)"/.exec(readFileSync(join(raiz, "products", "bedpanel", "src", "jogo", "ui.ts"), "utf8"))?.[1];
const jsonTexto = readFileSync(join(rp, "ui", "server_form.json"), "utf8") + readFileSync(join(rp, "ui", "bedhost", "bedhost_menu.json"), "utf8");
if (!marca) erros.push("MARCA_VISUAL não encontrada em src/jogo/ui.ts");
else if (!jsonTexto.includes(marca)) erros.push("o marcador do título (MARCA_VISUAL) não aparece nos arquivos de JSON UI");
else {
  const ocorrencias = (jsonTexto.match(new RegExp(marca.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) ?? []).length;
  if (ocorrencias < 3) erros.push(`o marcador deveria aparecer em server_form.json e no menu (achei ${ocorrencias} vezes)`);
}

// marcador do hub: existe no script, no JSON UI, e não contém o marcador da lista (o pack testa cada um separadamente)
const hub = /MARCA_HUB\s*=\s*"([^"]+)"/.exec(readFileSync(join(raiz, "products", "bedpanel", "src", "jogo", "ui.ts"), "utf8"))?.[1];
if (!hub) erros.push("MARCA_HUB não encontrada em src/jogo/ui.ts");
else {
  if (!jsonTexto.includes(hub)) erros.push("o marcador do hub (MARCA_HUB) não aparece nos arquivos de JSON UI");
  if (marca && hub.includes(marca)) erros.push("MARCA_HUB não pode conter MARCA_VISUAL");
}
for (let n = 1; n < 10; n++) if (!jsonTexto.includes(`§e§${n}§r`)) erros.push(`marcador da logo ${n} (§e§${n}§r) não aparece no JSON UI`);
if (!/EMBLEMAS\s*=\s*\["painel", "jogadores", "moderacao", "mundo", "admin", "comunidade", "sistemas", "personalizacao", "integracoes", "jogador"\]/.test(readFileSync(join(raiz, "products", "bedpanel", "src", "jogo", "ui.ts"), "utf8"))) erros.push("EMBLEMAS em ui.ts mudou: ajuste o JSON UI, tools/gerar_assets.py e este teste");
for (const n of ["painel", "jogadores", "moderacao", "mundo", "admin", "comunidade", "sistemas", "personalizacao", "integracoes", "jogador"]) if (!existsSync(join(rp, "textures", "bedhost", "ui", `emb_${n}.png`))) erros.push(`logo do menu não existe: emb_${n}.png`);
// glyphs de rank: a ordem em src/nucleo/glyphs.ts tem de ser a do desenho em tools/gerar_assets.py, e a folha tem de existir
{
  const ts = readFileSync(join(raiz, "products", "bedpanel", "src", "nucleo", "glyphs.ts"), "utf8");
  const py = readFileSync(join(raiz, "tools", "gerar_assets.py"), "utf8");
  const listaTs = /GLYPHS\s*=\s*\[([^\]]+)\]/.exec(ts)?.[1]?.match(/"([a-z]+)"/g)?.map((s) => s.replaceAll('"', ""));
  const bloco = /GLYPH_ARTE\s*=\s*\{([\s\S]*?)\n\}/.exec(py)?.[1] ?? "";
  const listaPy = [...bloco.matchAll(/^\s*"([a-z]+)":/gm)].map((m) => m[1]);
  if (!listaTs || listaTs.join() !== listaPy.join()) erros.push(`a lista de glyphs de ts (${listaTs?.join(",")}) não bate com a do gerador (${listaPy.join(",")})`);
  if (!existsSync(join(rp, "font", "glyph_E6.png"))) erros.push("rp/font/glyph_E6.png não existe (rode python tools/gerar_assets.py)");
}
// as 10 linhas de conexão, o nó central e os anéis têm de existir (o hub referencia liga_0..liga_9)
for (const n of ["no_central", "aneis", ...Array.from({ length: 10 }, (_, i) => `liga_${i}`)])
  if (!existsSync(join(rp, "textures", "bedhost", "ui", `${n}.png`))) erros.push(`textura do hub não existe: ${n}.png`);

if (erros.length) {
  console.error("Problemas no visual:\n - " + erros.join("\n - "));
  process.exit(1);
}
console.log(`visual ok: ${texturas.size} texturas, ${definidos.size} controles, marcador conferido.`);
