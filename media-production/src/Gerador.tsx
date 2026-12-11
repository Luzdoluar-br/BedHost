import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, getStaticFiles, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COR, FONTE } from "./tema";
import { Centro, Modulo, Pontos, Seta as SetaV, Titulo, suave, useEntrada } from "./pecas";
import { FPS, type Bloco, type VideoDef } from "./tipos";
import { Loaf, Nome, ASSINATURA, AUTORIA } from "./Marca";

const temArquivo = (nome: string): boolean => getStaticFiles().some((a) => a.name === nome);

const Rodape: React.FC<{ texto: string; de?: number }> = ({ texto, de = 90 }) => {
  const a = useEntrada(de);
  return <div style={{ position: "absolute", bottom: 255, left: 120, right: 120, textAlign: "center", fontFamily: FONTE, fontSize: 30, color: COR.claro, opacity: a }}>{texto}</div>;
};

const Passos: React.FC<{ passos: { texto: string; codigo?: string }[]; print?: string }> = ({ passos, print }) => {
  const usaPrint = print && temArquivo(`prints/${print}`);
  return (
    <div style={{ display: "flex", gap: 60, alignItems: "flex-start", width: 1640 }}>
      <div style={{ flex: 1 }}>
        {passos.map((p, i) => <PassoV key={i} n={i + 1} texto={p.texto} codigo={p.codigo} de={15 + i * 70} />)}
      </div>
      {usaPrint && <Img src={staticFile(`prints/${print}`)} style={{ width: 640, borderRadius: 10, border: `3px solid ${COR.eletrico}` }} />}
    </div>
  );
};
const PassoV: React.FC<{ n: number; texto: string; codigo?: string; de: number }> = ({ n, texto, codigo, de }) => {
  const a = useEntrada(de, 16);
  return (
    <div style={{ marginBottom: 26, opacity: a, transform: `translateX(${(1 - a) * 40}px)` }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <div style={{ minWidth: 52, height: 52, borderRadius: 26, background: COR.eletrico, color: COR.branco, fontFamily: FONTE, fontSize: 30, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", marginRight: 22 }}>{n}</div>
        <div style={{ fontFamily: FONTE, fontSize: 36, color: COR.branco }}>{texto}</div>
      </div>
      {codigo && <pre style={{ margin: "12px 0 0 74px", padding: "12px 18px", background: "rgba(0,0,0,0.55)", border: "1px solid rgba(140,200,255,0.4)", borderRadius: 8, fontFamily: "Consolas, 'Courier New', monospace", fontSize: 25, color: COR.claro, whiteSpace: "pre-wrap" }}>{codigo}</pre>}
    </div>
  );
};

const Intro: React.FC<{ titulo: string; sub: string; numero: number }> = ({ titulo, sub, numero }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = spring({ frame: f, fps, config: { damping: 13 } });
  const t = interpolate(f, [24, 50], [0, 1], suave);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: `translateY(${(1 - sp) * 60}px) scale(${0.7 + 0.3 * sp})`, opacity: sp }}><Loaf tamanho={300} /></div>
      <div style={{ marginTop: 20, opacity: t }}><Nome tamanho={110} /></div>
      <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 34, marginTop: 8, opacity: t }}>{ASSINATURA}</div>
      <div style={{ fontFamily: FONTE, color: COR.branco, fontSize: 56, fontWeight: 700, marginTop: 48, opacity: t, transform: `translateY(${(1 - t) * 24}px)` }}>{numero > 0 ? `${String(numero).padStart(2, "0")} · ` : ""}{titulo}</div>
      <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 30, marginTop: 6, opacity: t }}>{sub}</div>
    </AbsoluteFill>
  );
};

const Fecho: React.FC<{ titulo: string; sub: string }> = ({ titulo, sub }) => {
  const a = useEntrada(0, 25);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: a }}>
      <Loaf tamanho={200} />
      <div style={{ marginTop: 14 }}><Nome tamanho={84} /></div>
      <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 32, marginTop: 6 }}>{ASSINATURA}</div>
      <div style={{ fontFamily: FONTE, color: COR.branco, fontSize: 44, fontWeight: 700, marginTop: 40 }}>{titulo}</div>
      <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 30, marginTop: 6 }}>{sub}</div>
      <div style={{ fontFamily: FONTE, color: "rgba(140,200,255,0.7)", fontSize: 24, marginTop: 28 }}>{AUTORIA}</div>
    </AbsoluteFill>
  );
};

const Clipe: React.FC<{ arquivo: string; inicio?: number; zoom?: number }> = ({ arquivo, inicio = 0, zoom = 1 }) => {
  const a = useEntrada(0, 18);
  const ok = temArquivo(`clipes/${arquivo}`);
  return (
    <div style={{ width: 1020, height: 520, borderRadius: 12, overflow: "hidden", border: `4px solid ${COR.eletrico}`, boxShadow: "0 0 40px rgba(60,140,255,0.45)", opacity: a, transform: `scale(${0.96 + 0.04 * a})`, background: "#000", display: "flex", alignItems: "center", justifyContent: "center" }}>
      {ok ? <OffthreadVideo src={staticFile(`clipes/${arquivo}`)} startFrom={Math.round(inicio * FPS)} muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom})`, transformOrigin: "0 12%" }} /> : <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 34 }}>Clipe {arquivo} ainda não gravado</div>}
    </div>
  );
};

const Cena: React.FC<{ b: Bloco }> = ({ b }) => {
  switch (b.tipo) {
    case "intro": return <Intro titulo={b.titulo} sub={b.sub} numero={b.numero ?? 0} />;
    case "fecho": return <Fecho titulo={b.titulo} sub={b.sub} />;
    case "pontos": return (<><Titulo texto={b.titulo} sub={b.sub} /><Centro><Pontos itens={b.itens} passo={Math.max(24, Math.round((b.segundos * FPS * 0.6) / b.itens.length))} cor={b.cor === "claro" ? COR.claro : COR.eletrico} /></Centro></>);
    case "clipe": return (<><Titulo texto={b.titulo} sub={b.sub} /><Centro><div style={{ marginTop: -105 }}><Clipe arquivo={b.arquivo} inicio={b.inicio} zoom={b.zoom} /></div></Centro>{b.rodape && <Rodape texto={b.rodape} de={60} />}</>);
    case "passos": return (<><Titulo texto={b.titulo} sub={b.sub} /><Centro><Passos passos={b.passos} print={b.print} /></Centro></>);
    case "diagrama": return (
      <><Titulo texto={b.titulo} sub={b.sub} />
        <AbsoluteFill>
          {b.nos.map((n, i) => <Modulo key={n.nome} nome={n.nome} sub={n.sub} x={n.x} y={n.y} de={10 + i * 30} tracejado={n.tracejado} />)}
          {b.setas.map((s, i) => <SetaV key={i} x1={s.de[0]} y1={s.de[1]} x2={s.para[0]} y2={s.para[1]} de={40 + i * 30} rotulo={s.rotulo} />)}
        </AbsoluteFill>
        {b.rodape && <Rodape texto={b.rodape} de={150} />}</>
    );
  }
};

const partir = (texto: string): string[] => {
  const frases = texto.match(/[^.!?]+[.!?]+["”]?\s*|[^.!?]+$/g) ?? [texto];
  const out: string[] = [];
  let atual = "";
  for (const fr of frases.map((x) => x.trim()).filter(Boolean)) {
    if (atual && (atual + " " + fr).length > 150) { out.push(atual); atual = fr; } else atual = atual ? atual + " " + fr : fr;
  }
  if (atual) out.push(atual);
  return out;
};

/** Mostra a narração em trechos, cada um pelo tempo proporcional ao seu tamanho. */
const Legenda: React.FC<{ texto: string; frames: number }> = ({ texto, frames }) => {
  const f = useCurrentFrame();
  const partes = partir(texto);
  const total = partes.reduce((s, p) => s + p.length, 0) || 1;
  let acc = 0;
  let escolhida = partes[partes.length - 1] ?? "";
  for (const p of partes) { acc += (p.length / total) * frames; if (f < acc) { escolhida = p; break; } }
  return <div style={{ position: "absolute", bottom: 80, left: 140, right: 140, textAlign: "center", fontFamily: FONTE, fontSize: 36, color: COR.branco, background: "rgba(0,0,0,0.55)", borderRadius: 12, padding: "12px 24px", minHeight: 56 }}>{escolhida}</div>;
};

export const Gerador: React.FC<{ video: VideoDef }> = ({ video }) => {
  const f = useCurrentFrame();
  const total = video.blocos.reduce((s, b) => s + b.segundos * FPS, 0);
  let inicio = 0;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: `linear-gradient(${160 + (f / total) * 40}deg, ${COR.marinho}, ${COR.marinho2})` }} />
      {temArquivo("musica.ogg") && <Audio src={staticFile("musica.ogg")} volume={0.25} loop />}
      {temArquivo(`locucao-${video.id}.mp3`) && <Audio src={staticFile(`locucao-${video.id}.mp3`)} />}
      {video.blocos.map((b) => {
        const de = inicio;
        inicio += b.segundos * FPS;
        return (
          <Sequence key={b.id} from={de} durationInFrames={b.segundos * FPS} name={b.id}>
            <Cena b={b} />
            <Legenda texto={b.legenda} frames={b.segundos * FPS} />
          </Sequence>
        );
      })}
      <div style={{ position: "absolute", bottom: 26, left: 0, right: 0, textAlign: "center", fontFamily: FONTE, fontSize: 23, color: COR.claro, opacity: 0.75 }}>Bedloaf 2.0.0 · Developed by Kope · telas gravadas no Minecraft Bedrock</div>
    </AbsoluteFill>
  );
};
