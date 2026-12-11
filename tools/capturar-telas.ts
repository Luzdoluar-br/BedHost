// Captura as telas REAIS do BedPanel/BedChat/BedBridge: roda o código verdadeiro no jogo falso, abre o painel como Dono/Ajudante/Jogador
// e navega por todos os botões (profundidade 3), gravando título, texto, botões e ícones de cada formulário.
//   node --import tsx tools/capturar-telas.ts
// Saída: media-production/src/telas/telas.json (usada pelos vídeos).
import { mkdirSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const raiz = resolve(import.meta.dirname, "..");
register("../tests/ajudantes/mc-hooks.mjs", pathToFileURL(import.meta.dirname + "/"));
await import("../tests/ajudantes/mc-falso.mjs");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mc = (globalThis as any).__mc as any;
const e = mc.estado;

e.config = { bridge_url: "https://servico.exemplo", bridge_auth: "Bearer segredo-de-teste" };
e.servidor = (req: { uri: string }) => ({ status: 200, body: req.uri.endsWith("/mc/pendentes") ? JSON.stringify({ discord: true, mensagens: [], entregas: [] }) : "{}" });
const dono = mc.jogadorFalso("Eric", ["bedhost:dono"]);
const ajudante = mc.jogadorFalso("Caio", ["bedhost:ajudante"]);
const membro = mc.jogadorFalso("Ana");
e.jogadores.push(dono, ajudante, membro);

await import("../products/bedpanel/src/main.ts");
await import("../products/bedchat/src/main.ts");
await import("../products/bedbridge/src/main.ts");
await import("../products/bednet/src/main.ts");
const { abrirPrincipal } = await import("../products/bedpanel/src/jogo/menu_principal.ts");
const { pedirConfigChat } = await import("../products/bedpanel/src/jogo/menu_chat.ts");
const { abrirMenuJogador } = await import("../products/bedpanel/src/jogo/menu_jogador.ts");
mc.iniciar();

const espera = (): Promise<void> => new Promise((r) => setImmediate(r));
for (let t = 0; t < 400; t++) {
  mc.avancar();
  if (t % 20 === 0) await espera();
}

const limpar = (s: string): string => s.replace(/§./g, "").replace(/\s+/g, " ").trim();

interface Tela { papel: string; caminho: string[]; tipo: string; titulo: string; corpo?: string; botoes: { texto: string; icone?: string }[]; campos?: unknown[]; b1?: string; b2?: string }

async function rodar(_papel: string, abrir: (p: unknown) => Promise<void>, jogador: unknown, caminho: number[]): Promise<{ telas: any[]; escolhidos: string[] }> {
  const telas: any[] = [];
  const escolhidos: string[] = [];
  let passo = 0;
  e.responder = async (f: any) => {
    telas.push({ tipo: f.tipo, titulo: f.titulo ?? "", corpo: f.corpo, botoes: f.botoes, campos: f.campos, b1: f.b1, b2: f.b2 });
    if (f.tipo === "acao" && passo < caminho.length) {
      const i = caminho[passo++]!;
      escolhidos.push(limpar(f.botoes[i]?.texto ?? "?"));
      return { canceled: false, selection: i };
    }
    return { canceled: true };
  };
  let feito = false;
  const p = abrir(jogador).catch(() => undefined).then(() => { feito = true; });
  for (let t = 0; t < 3000 && !feito; t++) {
    mc.avancar();
    await espera();
  }
  void p;
  e.responder = null;
  return { telas, escolhidos };
}

const saida: Tela[] = [];
const vistos = new Set<string>();
async function explorar(papel: string, abrir: (p: unknown) => Promise<void>, jogador: unknown, profundidade: number): Promise<void> {
  const fila: number[][] = [[]];
  let rodadas = 0;
  while (fila.length && rodadas < 400) {
    const caminho = fila.shift()!;
    rodadas++;
    const { telas, escolhidos } = await rodar(papel, abrir, jogador, caminho);
    const alvo = telas[caminho.length];
    if (!alvo) continue;
    const chave = `${papel}|${escolhidos.join(">")}|${limpar(alvo.titulo)}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    saida.push({ papel, caminho: escolhidos, ...alvo });
    if (alvo.tipo === "acao" && caminho.length < profundidade) {
      alvo.botoes.forEach((b: { texto: string }, i: number) => {
        if (!/Voltar|Fechar/i.test(limpar(b.texto))) fila.push([...caminho, i]);
      });
    }
  }
}

await explorar("dono", abrirPrincipal as never, dono, 3);
await explorar("ajudante", abrirPrincipal as never, ajudante, 1);
// o chat responde por script event (assíncrono): pede a configuração e deixa o jogo falso andar até a tela abrir
const abrirChat = async (p: unknown): Promise<void> => {
  pedirConfigChat(p as never);
  for (let t = 0; t < 120; t++) {
    mc.avancar();
    await espera();
  }
};
await explorar("chat", abrirChat, dono, 2);
await explorar("jogador", abrirMenuJogador as never, membro, 2);

// linhas REAIS do chat: cada jogador fala e a linha formatada pelo BedChat (com rank do painel) é gravada como o Eric a recebeu
const falantes: [string, string[], string][] = [
  ["Ana", [], "alguém quer fazer a mina?"],
  ["Bia", ["bedhost:rank:vip"], "bora! me espera no spawn"],
  ["Caio", ["bedhost:moderador"], "lembrem: PvP só na arena"],
  ["Eric", ["bedhost:dono"], "evento começa em 10 minutos!"],
];
const jogadoresChat = falantes.map(([n, tags]) => (n === "Eric" ? dono : n === "Ana" ? membro : n === "Caio" ? mc.jogadorFalso("Caio2", tags) : mc.jogadorFalso(n, tags)));
for (const j of jogadoresChat) if (!e.jogadores.includes(j)) e.jogadores.push(j);
const { kv } = await import("../products/bedpanel/src/jogo/contexto.ts");
const { atribuirCompra } = await import("../products/bedpanel/src/nucleo/ranks.ts");
atribuirCompra(kv, "id-Bia", "vip", 30, Date.now());
// como no jogo real: o painel aplica o rank (tag) quando o jogador entra
for (const j of jogadoresChat) for (const fn of e.assinantes["playerSpawn"] ?? []) fn({ player: j, initialSpawn: true });
for (let k = 0; k < 40; k++) mc.avancar();
e.mensagensChat.length = 0;
dono.recebidas.length = 0;
for (let i = 0; i < falantes.length; i++) {
  const ev = { cancel: false, message: falantes[i]![2], sender: jogadoresChat[i] };
  for (const fn of e.assinantes["antes:chatSend"] ?? []) fn(ev);
  for (let k = 0; k < 6; k++) mc.avancar();
}
const linhasChat = (dono.recebidas as string[]).filter((m) => falantes.some((f) => m.includes(f[2])));
writeFileSync(resolve(raiz, "media-production", "src", "telas", "chat.json"), JSON.stringify(linhasChat, null, 1));
console.log("Linhas de chat gravadas:", linhasChat.length);

const destino = resolve(raiz, "media-production", "src", "telas", "telas.json");
mkdirSync(dirname(destino), { recursive: true });
writeFileSync(destino, JSON.stringify(saida, null, 1));
const porPapel: Record<string, number> = {};
for (const t of saida) porPapel[t.papel] = (porPapel[t.papel] ?? 0) + 1;
console.log(`Telas gravadas: ${saida.length}`, porPapel);
for (const t of saida.filter((x) => x.caminho.length <= 1)) console.log(`${t.papel} [${t.caminho.join(" > ")}] "${limpar(t.titulo)}" (${t.botoes.length} botões)`);
process.exit(0);
