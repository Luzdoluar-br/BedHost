/**
 * Reprodução das telas REAIS do BedPanel: usa os formulários capturados do código verdadeiro (src/telas/telas.json, gerado por
 * tools/capturar-telas.ts) e a geometria/texturas do resource pack (products/bedpanel/rp/ui/bedhost/bedhost_menu.json).
 */
import { Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { loadFont } from "@remotion/google-fonts/PixelifySans";
import telasJson from "./telas/telas.json";

const { fontFamily: PIXEL } = loadFont();

export interface Botao { texto: string; icone?: string }
export interface Campo { k: "texto" | "lista" | "slider" | "chave"; rotulo: string; dica?: string; padrao?: unknown; itens?: string[]; min?: number; max?: number }
export interface Tela { papel: string; caminho: string[]; tipo: "acao" | "modal" | "mensagem"; titulo: string; corpo?: string; botoes: Botao[]; campos?: Campo[]; b1?: string; b2?: string }
export const TELAS = telasJson as unknown as Tela[];

export const S = 2.5; // pixels de tela por unidade da interface do jogo
const EMBLEMAS = ["painel", "jogadores", "moderacao", "mundo", "admin", "comunidade", "sistemas", "personalizacao", "integracoes", "jogador"];
const TEXTO = "rgb(219,237,255)";
const MUDO = "rgb(140,178,242)";
const CORES: Record<string, string> = { "0": "#000", "1": "#00a", "2": "#0a0", "3": "#0aa", "4": "#a00", "5": "#a0a", "6": "#fa0", "7": "#aaa", "8": "#555", "9": "#55f", a: "#5f5", b: "#5ff", c: "#f55", d: "#f5f", e: "#ff5", f: "#fff" };

export const limpar = (s: string): string => s.replace(/§./g, "").replace(/\s+/g, " ").trim();

/** Título → { hub, emblema, texto } (tira os marcadores invisíveis que o pack usa para escolher o visual). */
export function lerTitulo(t: string): { hub: boolean; emblema: string; texto: string } {
  let hub = false, emblema = "painel", r = t;
  if (r.startsWith("§h§b§p§h§r")) { hub = true; r = r.slice("§h§b§p§h§r".length); const m = /^§e§(\d)§r/.exec(r); if (m) { emblema = EMBLEMAS[Number(m[1])] ?? "painel"; r = r.slice(m[0].length); } }
  else if (r.startsWith("§h§b§p§r")) r = r.slice("§h§b§p§r".length);
  return { hub, emblema, texto: r };
}

/** Glifo do pack: cada célula de 32 px da folha vira 16 unidades de tela (0,5 por pixel); a arte fica centrada na linha de texto. */
const Glifo: React.FC<{ cod: number }> = ({ cod }) => {
  const b = cod & 255, col = b & 15, lin = b >> 4, tam = 16;
  return <span style={{ display: "inline-block", width: tam, height: tam, margin: "-4px 0", verticalAlign: "middle", backgroundImage: `url(${staticFile("ui/glyph_E6.png")})`, backgroundSize: `${tam * 16}px ${tam * 16}px`, backgroundPosition: `${-col * tam}px ${-lin * tam}px`, imageRendering: "pixelated" }} />;
};

/** Texto com códigos de cor do Minecraft (§a, §l, §r...) e glifos do pack. */
export const Mc: React.FC<{ t: string; cor?: string }> = ({ t, cor = TEXTO }) => {
  const partes: React.ReactNode[] = [];
  let atual = cor, negrito = false, buf = "", k = 0;
  const solta = (): void => { if (buf) { partes.push(<span key={k++} style={{ color: atual, fontWeight: negrito ? 700 : 400 }}>{buf}</span>); buf = ""; } };
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (c === "§" && i + 1 < t.length) {
      solta();
      const x = t[++i]!;
      if (x === "r") { atual = cor; negrito = false; } else if (x === "l") negrito = true; else if (CORES[x]) atual = CORES[x]!;
    } else if (c === "\n") { solta(); partes.push(<br key={k++} />); }
    else if (c.charCodeAt(0) >= 0xe600 && c.charCodeAt(0) <= 0xe6ff) { solta(); partes.push(<Glifo key={k++} cod={c.charCodeAt(0)} />); }
    else buf += c;
  }
  solta();
  return <>{partes}</>;
};

const abs = (x: number, y: number, w: number, h: number, extra: React.CSSProperties = {}): React.CSSProperties => ({ position: "absolute", left: x, top: y, width: w, height: h, ...extra });
/** As texturas painel/botao/cabecalho têm nineslice_size 4 (16x16): bordas de 4 e miolo esticado, como no jogo. */
const tex = (nome: string): React.CSSProperties => ({ boxSizing: "border-box", borderStyle: "solid", borderWidth: 4, borderImage: `url(${staticFile(`ui/${nome}.png`)}) 4 fill / 4px stretch`, imageRendering: "pixelated" });
const textoBase: React.CSSProperties = { fontFamily: PIXEL, fontSize: 8, lineHeight: "9px", color: TEXTO, textShadow: "1px 1px 0 rgba(0,0,0,0.65)" };

/** Geometria: centro (unidades) de cada botão da tela, para o cursor ir até ele. */
export function centroBotao(t: Tela, i: number): [number, number] {
  const { hub } = lerTitulo(t.titulo);
  if (hub && t.botoes.length <= 10) return [(i % 2) * 212 + 8 + 56, Math.floor(i / 2) * 38 + 46 + 15 + 0];
  return [145, 32 + 2 + temCorpo(t) + i * 34 + 16];
}
const temCorpo = (t: Tela): number => (t.corpo ? Math.ceil(((t.corpo.length * 4.5) / 270 + (t.corpo.split("\n").length - 1) + 1)) * 9 + 6 : 0);
const larguraTela = (t: Tela): number => (lerTitulo(t.titulo).hub && t.botoes.length <= 10 ? 340 : 290);
const alturaTela = (t: Tela): number => (lerTitulo(t.titulo).hub && t.botoes.length <= 10 ? 236 : 232);

const Rotulo: React.FC<{ b: Botao; w: number; h: number; hover: boolean; press: boolean }> = ({ b, w, h, hover, press }) => (
  <div style={abs(0, 0, w, h, { ...tex(press ? "botao_press" : hover ? "botao_hover" : "botao") })}>
    <div style={{ position: "absolute", left: 5, top: 0, height: h, display: "flex", alignItems: "center" }}>
      {b.icone && <Img src={staticFile(`ui/${b.icone.replace("textures/bedhost/ui/", "")}.png`)} style={{ width: 22, height: 22, imageRendering: "pixelated", marginRight: 4 }} />}
      <div style={{ ...textoBase, width: w - 5 - (b.icone ? 28 : 0) - 4, overflow: "hidden" }}><Mc t={b.texto} /></div>
    </div>
  </div>
);

const Quadro: React.FC<{ w: number; h: number; titulo: string }> = ({ w, h, titulo }) => (
  <>
    <div style={abs(0, 0, w, h, tex("painel"))} />
    <div style={abs(2, 2, w - 4, 26, tex("cabecalho"))} />
    <Img src={staticFile("ui/logo.png")} style={abs(8, 5, 20, 20, { imageRendering: "pixelated" })} />
    <div style={abs(40, 10, w - 80, 10, { ...textoBase, color: "#fff", textAlign: "center", fontWeight: 700 })}><Mc t={titulo} cor="#fff" /></div>
    <Img src={staticFile("ui/fechar.png")} style={abs(w - 7 - 16, 6, 16, 16, { imageRendering: "pixelated" })} />
  </>
);

/** Um formulário de botões (hub ou lista). `alvo` = botão em destaque; `estado` = hover ou pressionado. */
export const TelaAcao: React.FC<{ t: Tela; alvo?: number; estado?: "hover" | "press" | "nenhum"; frame?: number }> = ({ t, alvo = -1, estado = "nenhum", frame = 0 }) => {
  const { hub: querHub, emblema, texto } = lerTitulo(t.titulo);
  const hub = querHub && t.botoes.length <= 10;
  const w = larguraTela(t), h = alturaTela(t);
  const pulso = (s: number, de: number, ate: number): number => de + (ate - de) * (0.5 - 0.5 * Math.cos((frame / 30 / s) * Math.PI));
  if (hub) {
    return (
      <div style={abs(0, 0, w, h)}>
        <Quadro w={w} h={h} titulo={texto} />
        <div style={abs(6, 33, w - 12, 10, { ...textoBase, color: MUDO, textAlign: "center" })}><Mc t={(t.corpo ?? "").split("\n")[0] ?? ""} cor={MUDO} /></div>
        <div style={abs(8, 46, 324, 182)}>
          <Img src={staticFile("ui/aneis.png")} style={abs(112, 0, 100, 182, { opacity: pulso(3.1, 0.25, 1), imageRendering: "pixelated" })} />
          {t.botoes.map((_, i) => <Img key={`l${i}`} src={staticFile(`ui/liga_${i}.png`)} style={abs(i % 2 ? 162 : 112, 0, 50, 182, { opacity: pulso(1.7, 0.3, 1), imageRendering: "pixelated" })} />)}
          <Img src={staticFile(`ui/emb_${emblema}.png`)} style={abs(134, 63, 56, 56, { imageRendering: "pixelated" })} />
          {t.botoes.map((b, i) => (
            <div key={i} style={abs((i % 2) * 212, Math.floor(i / 2) * 38, 112, 30)}>
              <Rotulo b={b} w={112} h={30} hover={alvo === i && estado === "hover"} press={alvo === i && estado === "press"} />
            </div>
          ))}
        </div>
      </div>
    );
  }
  const corpoH = temCorpo(t);
  const total = corpoH + t.botoes.length * 34;
  const vis = h - 38;
  const alvoY = alvo >= 0 ? corpoH + alvo * 34 + 34 : 0;
  const rolar = Math.max(0, Math.min(total - vis, alvoY - vis + 4));
  return (
    <div style={abs(0, 0, w, h)}>
      <Quadro w={w} h={h} titulo={texto} />
      <div style={abs(6, 32, w - 12, vis, { overflow: "hidden" })}>
        <div style={{ transform: `translateY(${-rolar}px)` }}>
          {t.corpo && <div style={{ ...textoBase, padding: "2px 2px 4px 2px", height: corpoH, boxSizing: "border-box", overflow: "hidden" }}><Mc t={t.corpo} /></div>}
          {t.botoes.map((b, i) => (
            <div key={i} style={{ position: "relative", height: 34, width: w - 12 - 4 }}>
              <div style={abs(0, 0, w - 16, 32)}><Rotulo b={b} w={w - 16} h={32} hover={alvo === i && estado === "hover"} press={alvo === i && estado === "press"} /></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/** Formulário com campos (texto, lista, controle deslizante, chave). Visual simples e escuro, como o formulário padrão. */
export const TelaModal: React.FC<{ t: Tela }> = ({ t }) => {
  const campos = (t.campos ?? []).slice(0, 7);
  const w = 300, h = 30 + campos.length * 34 + 34;
  const titulo = lerTitulo(t.titulo).texto;
  return (
    <div style={abs(0, 0, w, h, { background: "#262626", border: "2px solid #6b6b6b", boxSizing: "border-box" })}>
      <div style={abs(0, 0, w, 20, { ...textoBase, textAlign: "center", lineHeight: "20px", background: "#3a3a3a", color: "#fff" })}><Mc t={titulo} cor="#fff" /></div>
      {campos.map((c, i) => (
        <div key={i} style={abs(10, 26 + i * 34, w - 20, 32)}>
          <div style={{ ...textoBase, color: "#ddd", whiteSpace: "nowrap", overflow: "hidden" }}><Mc t={c.rotulo} cor="#ddd" /></div>
          {c.k === "texto" && <div style={abs(0, 11, w - 20, 16, { background: "#0f0f0f", border: "1px solid #777", boxSizing: "border-box", ...textoBase, color: c.padrao ? "#fff" : "#777", paddingLeft: 3, lineHeight: "14px", overflow: "hidden", whiteSpace: "nowrap" })}>{String(c.padrao || c.dica || "").slice(0, 46)}</div>}
          {c.k === "lista" && <div style={abs(0, 11, w - 20, 16, { background: "#0f0f0f", border: "1px solid #777", boxSizing: "border-box", ...textoBase, paddingLeft: 3, lineHeight: "14px" })}>{(c.itens ?? [])[Number(c.padrao) || 0] ?? ""} <span style={{ float: "right", paddingRight: 4 }}>▾</span></div>}
          {c.k === "slider" && <div style={abs(0, 17, w - 20, 4, { background: "#555" })}><div style={abs(((Number(c.padrao) - (c.min ?? 0)) / Math.max(1, (c.max ?? 1) - (c.min ?? 0))) * (w - 28), -3, 8, 10, { background: "#ddd" })} /></div>}
          {c.k === "chave" && <div style={abs(w - 56, 2, 26, 12, { background: c.padrao ? "#2aa84a" : "#555", borderRadius: 6 })}><div style={abs(c.padrao ? 15 : 1, 1, 10, 10, { background: "#fff", borderRadius: 5 })} /></div>}
        </div>
      ))}
      <div style={abs(w / 2 - 40, h - 28, 80, 20, { background: "#4a4a4a", border: "1px solid #888", boxSizing: "border-box", ...textoBase, textAlign: "center", lineHeight: "18px", color: "#fff" })}>Enviar</div>
    </div>
  );
};

export const tamanhoDe = (t: Tela): [number, number] => (t.tipo === "modal" ? [300, 30 + Math.min(7, (t.campos ?? []).length) * 34 + 34] : [larguraTela(t), alturaTela(t)]);

/** Procura a tela capturada: papel + caminho (cada rótulo casa pelo começo do texto do botão). */
export function acharTela(papel: string, rotulos: string[]): Tela | undefined {
  return TELAS.find((x) => x.papel === papel && x.caminho.length === rotulos.length && rotulos.every((r, j) => limpar(x.caminho[j] ?? "").startsWith(r)));
}

/** Telas encadeadas: a cada `por` frames o cursor vai ao botão certo, clica, e a próxima tela aparece. */
export const Navegacao: React.FC<{ papel: string; rotulos: string[]; por: number }> = ({ papel, rotulos, por }) => {
  const f = useCurrentFrame();
  const raiz = acharTela(papel, []);
  const cadeia: Tela[] = raiz ? [raiz] : [];
  for (let k = 1; k <= rotulos.length; k++) { const t = acharTela(papel, rotulos.slice(0, k)); if (t) cadeia.push(t); }
  if (!cadeia.length) return <div style={{ color: "#f55", fontSize: 40 }}>Tela não capturada: {papel} / {rotulos.join(" > ")}</div>;
  const idx = Math.min(cadeia.length - 1, Math.floor(f / por));
  const t0 = f - idx * por;
  const tela = cadeia[idx]!;
  const proxima = cadeia[idx + 1];
  const ultimo = !proxima;
  const alvo = proxima ? tela.botoes.findIndex((b) => limpar(b.texto).startsWith(rotulos[idx]!)) : -1;
  const [cw, ch] = tamanhoDe(tela);
  const andar = interpolate(t0, [6, por - 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const estado = !proxima ? "nenhum" : t0 >= por - 8 ? "press" : t0 >= por - 20 ? "hover" : "nenhum";
  const [ax, ay] = alvo >= 0 ? centroBotao(tela, alvo) : [cw / 2, ch / 2];
  const partida: [number, number] = idx > 0 ? [cw / 2, ch - 8] : [cw / 2 + 40, ch + 10];
  const cx = partida[0] + (ax - partida[0]) * andar, cy = partida[1] + (ay - partida[1]) * andar;
  const entrada = interpolate(t0, [0, 6], [0, 1], { extrapolateRight: "clamp" });
  void ultimo;
  return (
    <div style={{ width: cw * S, height: ch * S, position: "relative", opacity: 0.4 + 0.6 * entrada }}>
      <div style={{ transform: `scale(${S})`, transformOrigin: "0 0", width: cw, height: ch, position: "absolute", left: 0, top: 0 }}>
        {tela.tipo === "modal" ? <TelaModal t={tela} /> : <TelaAcao t={tela} alvo={alvo} estado={estado} frame={f} />}
        {proxima && <Cursor x={cx} y={cy} />}
      </div>
    </div>
  );
};

const Cursor: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <svg width={12} height={16} viewBox="0 0 12 16" style={{ position: "absolute", left: x, top: y, zIndex: 50, filter: "drop-shadow(1px 1px 0 rgba(0,0,0,0.6))" }}>
    <path d="M0 0 L0 12 L3 9 L5.5 15 L7.5 14 L5 8 L9 8 Z" fill="#fff" stroke="#000" strokeWidth={0.8} />
  </svg>
);

/** Uma tela parada (sem navegação), com destaque opcional. */
export const TelaFixa: React.FC<{ papel: string; rotulos: string[]; alvo?: string }> = ({ papel, rotulos, alvo }) => {
  const f = useCurrentFrame();
  const tela = acharTela(papel, rotulos);
  if (!tela) return <div style={{ color: "#f55", fontSize: 40 }}>Tela não capturada: {papel} / {rotulos.join(" > ")}</div>;
  const [cw, ch] = tamanhoDe(tela);
  const i = alvo ? tela.botoes.findIndex((b) => limpar(b.texto).startsWith(alvo)) : -1;
  return (
    <div style={{ width: cw * S, height: ch * S, position: "relative" }}>
      <div style={{ transform: `scale(${S})`, transformOrigin: "0 0", width: cw, height: ch, position: "absolute" }}>
        {tela.tipo === "modal" ? <TelaModal t={tela} /> : <TelaAcao t={tela} alvo={i} estado={i >= 0 ? "hover" : "nenhum"} frame={f} />}
      </div>
    </div>
  );
};
