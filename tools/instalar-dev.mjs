// Instala os packs compilados (dist/) direto num mundo do Minecraft Bedrock para Windows, para testar.
//   node tools/instalar-dev.mjs "NomeDoMundo" [--sem-visual]
//   --com-chat:   também instala o BedChat (exige "APIs Beta" ligadas no mundo; sem elas o mundo mostra erro de pack).
//   --com-ponte:  também instala o BedBridge (carrega em qualquer mundo com Beta; sem o BedNet ele só avisa "sem rede").
//   --com-rede:   também instala o BedNet (faz as chamadas HTTP; só carrega em servidor dedicado: o jogo comum não tem o módulo de rede).
//   --sem-visual: não instala (e remove, se houver) o pack BedPanel_RP. Use em mundos onde outro addon também muda os formulários
//                 (só um pack pode sobrescrever ui/server_form.json; o que ficar por cima vence).
// - Procura o mundo pelo nome (levelname.txt) em todas as pastas com.mojang conhecidas.
// - Copia BedPanel_BP e BedPanel_RP para dentro do mundo (behavior_packs / resource_packs).
// - Ativa os packs em world_behavior_packs.json / world_resource_packs.json, guardando uma cópia (.bak_bedhost) antes da PRIMEIRA mudança.
// - Não mexe em nada além disso. Feche o mundo no jogo antes de rodar.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, copyFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const nomeMundo = process.argv[2];
const semVisual = process.argv.includes("--sem-visual");
const comChat = process.argv.includes("--com-chat");
const comPonte = process.argv.includes("--com-ponte");
const comRede = process.argv.includes("--com-rede");
if (!nomeMundo) {
  console.error('Uso: node tools/instalar-dev.mjs "NomeDoMundo"');
  process.exit(1);
}

function pastasMojang() {
  const appdata = process.env.APPDATA;
  const local = process.env.LOCALAPPDATA;
  const saida = [];
  if (appdata) {
    const usuarios = join(appdata, "Minecraft Bedrock", "Users");
    if (existsSync(usuarios)) {
      for (const u of readdirSync(usuarios)) saida.push(join(usuarios, u, "games", "com.mojang"));
    }
  }
  if (local) saida.push(join(local, "Packages", "Microsoft.MinecraftUWP_8wekyb3d8bbwe", "LocalState", "games", "com.mojang"));
  return saida.filter((p) => existsSync(join(p, "minecraftWorlds")));
}

function acharMundo() {
  const achados = [];
  for (const mojang of pastasMojang()) {
    const mundos = join(mojang, "minecraftWorlds");
    for (const id of readdirSync(mundos)) {
      const arq = join(mundos, id, "levelname.txt");
      if (existsSync(arq) && readFileSync(arq, "utf8").trim().toLowerCase() === nomeMundo.toLowerCase()) achados.push(join(mundos, id));
    }
  }
  return achados;
}

const mundos = acharMundo();
if (mundos.length === 0) {
  console.error(`Mundo "${nomeMundo}" não encontrado. Crie-o no jogo primeiro (ou confira o nome).`);
  process.exit(1);
}
if (mundos.length > 1) {
  console.error(`Há ${mundos.length} mundos com o nome "${nomeMundo}":\n${mundos.join("\n")}\nUse um nome único.`);
  process.exit(1);
}
const mundo = mundos[0];

const manifesto = (caminho) => JSON.parse(readFileSync(caminho, "utf8").replace(/^﻿/, ""));
const bpSrc = join(raiz, "dist", "BedPanel_BP");
const rpSrc = join(raiz, "dist", "BedPanel_RP");
if (!existsSync(bpSrc) || !existsSync(rpSrc)) {
  console.error("Rode `npm run build` antes (a pasta dist/ não existe).");
  process.exit(1);
}

function copiar(src, destinoPai, nome) {
  mkdirSync(destinoPai, { recursive: true });
  const destino = join(destinoPai, nome);
  rmSync(destino, { recursive: true, force: true });
  cpSync(src, destino, { recursive: true });
  return destino;
}

function ativar(arquivo, id, versao) {
  const caminho = join(mundo, arquivo);
  let lista = [];
  if (existsSync(caminho)) {
    const bruto = readFileSync(caminho, "utf8").replace(/^﻿/, "").trim();
    lista = bruto ? JSON.parse(bruto) : [];
    if (!Array.isArray(lista)) throw new Error(`${arquivo} não é uma lista`);
    const bak = `${caminho}.bak_bedhost`;
    if (!existsSync(bak)) copyFileSync(caminho, bak);
  }
  lista = lista.filter((x) => x.pack_id !== id);
  lista.push({ pack_id: id, version: versao });
  writeFileSync(caminho, JSON.stringify(lista, null, 2));
}

function desativar(arquivo, id) {
  const caminho = join(mundo, arquivo);
  if (!existsSync(caminho)) return;
  const bruto = readFileSync(caminho, "utf8").replace(/^\uFEFF/, "").trim();
  const lista = bruto ? JSON.parse(bruto) : [];
  if (!lista.some((x) => x.pack_id === id)) return;
  const bak = `${caminho}.bak_bedhost`;
  if (!existsSync(bak)) copyFileSync(caminho, bak);
  writeFileSync(caminho, JSON.stringify(lista.filter((x) => x.pack_id !== id), null, 2));
}

const bp = manifesto(join(bpSrc, "manifest.json"));
const rp = manifesto(join(rpSrc, "manifest.json"));
copiar(bpSrc, join(mundo, "behavior_packs"), "BedPanel_BP");
ativar("world_behavior_packs.json", bp.header.uuid, bp.header.version);
if (semVisual) {
  rmSync(join(mundo, "resource_packs", "BedPanel_RP"), { recursive: true, force: true });
  desativar("world_resource_packs.json", rp.header.uuid);
} else {
  copiar(rpSrc, join(mundo, "resource_packs"), "BedPanel_RP");
  ativar("world_resource_packs.json", rp.header.uuid, rp.header.version);
}

for (const [ativo, nome] of [[comChat, "BedChat"], [comPonte, "BedBridge"], [comRede, "BedNet"]]) {
  const src = join(raiz, "dist", `${nome}_BP`);
  if (!ativo) continue;
  if (!existsSync(src)) {
    console.error(`dist/${nome}_BP não existe: rode npm run build.`);
    process.exit(1);
  }
  const m = manifesto(join(src, "manifest.json"));
  copiar(src, join(mundo, "behavior_packs"), `${nome}_BP`);
  ativar("world_behavior_packs.json", m.header.uuid, m.header.version);
  console.log(`  ${nome}_BP ${m.header.version.join(".")} ativado.`);
}

console.log(`Instalado no mundo "${nomeMundo}":\n  ${mundo}\n  BedPanel_BP ${bp.header.version.join(".")} ativado; visual (BedPanel_RP) ${semVisual ? "NÃO instalado" : `${rp.header.version.join(".")} ativado`}.`);
console.log("Abra o mundo e use /bedhost:painel (equipe) ou /bedhost:menu (jogador).");
