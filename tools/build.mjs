// Gera os arquivos instaláveis do BedPanel em dist/.
//   node tools/build.mjs
// Passos: confere versões -> checa tipos (tsc) -> empacota o script (esbuild) -> monta as pastas dos packs -> zipa
// (.mcpack, .mcaddon) em ordem e data fixas -> grava os hashes SHA-256.
import { build } from "esbuild";
import { zipSync } from "fflate";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const produto = join(raiz, "products", "bedpanel");
const dist = join(raiz, "dist");

const pacote = JSON.parse(readFileSync(join(raiz, "package.json"), "utf8"));
const versao = pacote.version;
const versaoArray = versao.split(".").map(Number);

function falhar(msg) {
  console.error(`\nERRO: ${msg}`);
  process.exit(1);
}

// 1. versões coerentes entre package.json, manifestos e o código
for (const [nome, caminho] of [["BP", "bp/manifest.json"], ["RP", "rp/manifest.json"]]) {
  const m = JSON.parse(readFileSync(join(produto, caminho), "utf8"));
  const lista = [m.header.version, ...m.modules.map((x) => x.version)];
  for (const v of lista) if (JSON.stringify(v) !== JSON.stringify(versaoArray)) falhar(`versão do manifesto ${nome} (${v.join(".")}) diferente do package.json (${versao}).`);
}
const ctx = readFileSync(join(produto, "src", "jogo", "contexto.ts"), "utf8");
if (!ctx.includes(`VERSAO_PAINEL = "${versao}"`)) falhar(`VERSAO_PAINEL em contexto.ts precisa ser "${versao}".`);

// 1b. módulos opcionais (BedChat, BedBridge e BedNet): manifesto na mesma versão
const EXTRAS = [
  { pasta: "bedchat", nome: "BedChat", externos: ["@minecraft/server"] },
  { pasta: "bedbridge", nome: "BedBridge", externos: ["@minecraft/server"] },
  { pasta: "bednet", nome: "BedNet", externos: ["@minecraft/server", "@minecraft/server-net", "@minecraft/server-admin"] },
];
for (const x of EXTRAS) {
  const m = JSON.parse(readFileSync(join(raiz, "products", x.pasta, "bp", "manifest.json"), "utf8"));
  for (const v of [m.header.version, ...m.modules.map((y) => y.version)]) if (JSON.stringify(v) !== JSON.stringify(versaoArray)) falhar(`versão do manifesto ${x.nome} (${v.join(".")}) diferente do package.json (${versao}).`);
}

// 2. tipos
console.log("• conferindo tipos (tsc)...");
const tsc = spawnSync(process.execPath, [join(raiz, "node_modules", "typescript", "bin", "tsc"), "-p", join(raiz, "tsconfig.json"), "--noEmit"], { stdio: "inherit" });
if (tsc.status !== 0) falhar("o TypeScript encontrou erros.");

// 2b. visual (JSON UI)
console.log("• conferindo o visual (JSON UI)...");
const vis = spawnSync(process.execPath, [join(raiz, "tools", "verificar-ui.mjs")], { stdio: "inherit" });
if (vis.status !== 0) falhar("o visual tem problemas.");

// 3. pastas dos packs
rmSync(dist, { recursive: true, force: true });
const bpDir = join(dist, "BedPanel_BP");
const rpDir = join(dist, "BedPanel_RP");
mkdirSync(bpDir, { recursive: true });
cpSync(join(produto, "bp"), bpDir, { recursive: true });
cpSync(join(produto, "rp"), rpDir, { recursive: true });

console.log("• empacotando o script (esbuild)...");
await build({
  entryPoints: [join(produto, "src", "main.ts")],
  outfile: join(bpDir, "scripts", "main.js"),
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  external: ["@minecraft/server", "@minecraft/server-ui"],
  minify: false,
  sourcemap: false,
  legalComments: "none",
  banner: { js: `// BedPanel ${versao} (BedHost) - gerado por tools/build.mjs a partir de products/bedpanel/src. Não edite este arquivo.` },
  logLevel: "warning",
});

// 3b. módulos opcionais
const extrasDir = {};
for (const x of EXTRAS) {
  const dir = join(dist, `${x.nome}_BP`);
  extrasDir[x.nome] = dir;
  mkdirSync(dir, { recursive: true });
  cpSync(join(raiz, "products", x.pasta, "bp"), dir, { recursive: true });
  await build({
    entryPoints: [join(raiz, "products", x.pasta, "src", "main.ts")],
    outfile: join(dir, "scripts", "main.js"),
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: "es2022",
    external: x.externos,
    minify: false,
    sourcemap: false,
    legalComments: "none",
    banner: { js: `// ${x.nome} ${versao} (BedHost) - gerado por tools/build.mjs a partir de products/${x.pasta}/src. Não edite este arquivo.` },
    logLevel: "warning",
  });
  if (!existsSync(join(dir, "scripts", "main.js"))) falhar(`${x.nome}: scripts/main.js não foi gerado.`);
}

// 4. zip determinístico
function listar(dir) {
  const saida = [];
  for (const nome of readdirSync(dir).sort()) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) saida.push(...listar(caminho));
    else saida.push(caminho);
  }
  return saida;
}
const MTIME = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
function zipar(pastas) {
  const arquivos = {};
  for (const [prefixo, dir] of pastas) {
    for (const f of listar(dir)) {
      const nomeNoZip = (prefixo ? `${prefixo}/` : "") + relative(dir, f).split(sep).join("/");
      arquivos[nomeNoZip] = [new Uint8Array(readFileSync(f)), { mtime: MTIME, level: 9 }];
    }
  }
  const ordenado = Object.fromEntries(Object.entries(arquivos).sort(([a], [b]) => a.localeCompare(b)));
  return zipSync(ordenado);
}
const saidas = {
  [`BedPanel-${versao}.mcaddon`]: zipar([["BedPanel_BP", bpDir], ["BedPanel_RP", rpDir]]),
  [`BedPanel_BP-${versao}.mcpack`]: zipar([["", bpDir]]),
  [`BedPanel_RP-${versao}.mcpack`]: zipar([["", rpDir]]),
  ...Object.fromEntries(EXTRAS.map((x) => [`${x.nome}-${versao}.mcpack`, zipar([["", extrasDir[x.nome]]])])),
};
const hashes = [];
for (const [nome, bytes] of Object.entries(saidas)) {
  writeFileSync(join(dist, nome), bytes);
  hashes.push(`${createHash("sha256").update(bytes).digest("hex")}  ${nome}`);
}
writeFileSync(join(dist, "SHA256SUMS.txt"), hashes.join("\n") + "\n");

console.log("\nPronto. Arquivos em dist/:");
for (const h of hashes) console.log("  " + h);
if (!existsSync(join(bpDir, "scripts", "main.js"))) falhar("scripts/main.js não foi gerado.");
