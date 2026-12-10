import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, getStaticFiles, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COR, FONTE } from "./tema";
import { Caixa, Centro, ChatAnimado, Modulo, Pontos, Seta as SetaV, Titulo, suave, useEntrada } from "./pecas";
import { FPS, type Bloco, type VideoDef } from "./tipos";
import { Navegacao, S, TelaFixa } from "./Jogo";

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

const Intro: React.FC<{ titulo: string; sub: string }> = ({ titulo, sub }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f, fps, config: { damping: 14 } });
  const t = interpolate(f, [18, 42], [0, 1], suave);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <Img src={staticFile("logo.png")} style={{ width: 300, transform: `scale(${0.6 + 0.4 * s})`, opacity: s }} />
      <div style={{ fontFamily: FONTE, color: COR.branco, fontSize: 104, fontWeight: 700, marginTop: 18, opacity: t, transform: `translateY(${(1 - t) * 30}px)` }}>{titulo}</div>
      <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 40, opacity: t }}>{sub}</div>
    </AbsoluteFill>
  );
};

const Fecho: React.FC<{ titulo: string; sub: string }> = ({ titulo, sub }) => {
  const a = useEntrada(0, 25);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: a }}>
      <Img src={staticFile("logo.png")} style={{ width: 190, marginBottom: 18 }} />
      <div style={{ fontFamily: FONTE, color: COR.branco, fontSize: 78, fontWeight: 700 }}>{titulo}</div>
      <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 38, marginTop: 10 }}>{sub}</div>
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
    case "intro": return <Intro titulo={b.titulo} sub={b.sub} />;
    case "fecho": return <Fecho titulo={b.titulo} sub={b.sub} />;
    case "pontos": return (<><Titulo texto={b.titulo} sub={b.sub} /><Centro><Pontos itens={b.itens} passo={Math.max(24, Math.round((b.segundos * FPS * 0.6) / b.itens.length))} cor={b.cor === "claro" ? COR.claro : COR.eletrico} /></Centro></>);
    case "clipe": return (<><Titulo texto={b.titulo} sub={b.sub} /><Centro><div style={{ marginTop: -105 }}><Clipe arquivo={b.arquivo} inicio={b.inicio} zoom={b.zoom} /></div></Centro>{b.rodape && <Rodape texto={b.rodape} de={60} />}</>);
    case "navegar": {
      const por = Math.max(45, Math.min(120, Math.round((b.segundos * FPS) / (b.rotulos.length + 1))));
      return (<><Titulo texto={b.titulo} sub={b.sub} /><Centro><div style={{ marginTop: -10 }}><Navegacao papel={b.papel} rotulos={b.rotulos} por={por} /></div></Centro>{b.rodape && <Rodape texto={b.rodape} de={60} />}</>);
    }
    case "duas": return (
      <><Titulo texto={b.titulo} sub={b.sub} />
        <Centro><div style={{ display: "flex", gap: 70, alignItems: "flex-start", marginTop: -20 }}>
          {b.itens.map((it) => (
            <div key={it.rotulo} style={{ textAlign: "center" }}>
              <div style={{ transform: `scale(0.64)`, transformOrigin: "top center", height: 0 }}><div style={{ display: "inline-block" }}><TelaFixa papel={it.papel} rotulos={it.rotulos} /></div></div>
              <div style={{ height: 232 * S * 0.64 + 18 }} />
              <div style={{ fontFamily: FONTE, fontSize: 30, color: COR.claro }}>{it.rotulo}</div>
            </div>
          ))}
        </div></Centro>
        {b.rodape && <Rodape texto={b.rodape} de={60} />}</>
    );
    case "chat": return (<><Titulo texto={b.titulo} sub={b.sub} /><Centro><ChatAnimado linhas={b.linhas} passo={55} /></Centro>{b.rodape && <Rodape texto={b.rodape} de={200} />}</>);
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

const Legenda: React.FC<{ texto: string }> = ({ texto }) => (
  <div style={{ position: "absolute", bottom: 80, left: 140, right: 140, textAlign: "center", fontFamily: FONTE, fontSize: 34, color: COR.branco, background: "rgba(0,0,0,0.45)", borderRadius: 12, padding: "12px 24px" }}>{texto}</div>
);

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
            <Legenda texto={b.legenda} />
          </Sequence>
        );
      })}
      <div style={{ position: "absolute", bottom: 26, left: 0, right: 0, textAlign: "center", fontFamily: FONTE, fontSize: 23, color: COR.claro, opacity: 0.75 }}>Telas gravadas no Minecraft Bedrock com os addons BedHost instalados</div>
    </AbsoluteFill>
  );
};
