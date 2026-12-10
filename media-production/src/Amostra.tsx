import { AbsoluteFill, Easing, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COR, FONTE } from "./tema";

const ITENS = ["Comunidade", "Loja", "Clãs", "Zaps", "Personalização", "Integrações"];
const suave = { easing: Easing.out(Easing.cubic), extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const Fundo: React.FC = () => {
  const f = useCurrentFrame();
  const g = interpolate(f, [0, 300], [0, 40]);
  return <AbsoluteFill style={{ background: `linear-gradient(${160 + g}deg, ${COR.marinho}, ${COR.marinho2})` }} />;
};

const Abertura: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f, fps, config: { damping: 14 } });
  const texto = interpolate(f, [18, 40], [0, 1], suave);
  const sai = interpolate(f, [75, 90], [1, 0], suave);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: sai }}>
      <Img src={staticFile("logo.png")} style={{ width: 300, transform: `scale(${0.6 + 0.4 * s})`, opacity: s }} />
      <div style={{ fontFamily: FONTE, color: COR.branco, fontSize: 96, fontWeight: 700, marginTop: 24, opacity: texto, transform: `translateY(${(1 - texto) * 30}px)` }}>BedPanel 2.0</div>
      <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 38, opacity: texto }}>Administração do seu servidor, dentro do jogo</div>
    </AbsoluteFill>
  );
};

const Menu: React.FC = () => {
  const f = useCurrentFrame();
  const entra = interpolate(f, [0, 20], [0, 1], suave);
  const sai = interpolate(f, [110, 125], [1, 0], suave);
  const destaque = Math.min(ITENS.length - 1, Math.floor(Math.max(0, f - 30) / 14));
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: entra * sai }}>
      <div style={{ width: 760, background: "rgba(7,18,48,0.92)", border: `3px solid ${COR.eletrico}`, borderRadius: 18, padding: 32, transform: `translateY(${(1 - entra) * 40}px)`, boxShadow: `0 0 60px rgba(47,128,255,0.35)` }}>
        <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 40, fontWeight: 700, marginBottom: 20 }}>Painel</div>
        {ITENS.map((nome, i) => (
          <div key={nome} style={{ fontFamily: FONTE, fontSize: 36, color: COR.branco, padding: "14px 22px", marginBottom: 10, borderRadius: 10, background: i === destaque ? COR.eletrico : "rgba(47,128,255,0.12)", transform: `translateX(${i === destaque ? 14 : 0}px)` }}>
            {nome}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const Fecho: React.FC = () => {
  const f = useCurrentFrame();
  const a = interpolate(f, [0, 20], [0, 1], suave);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: a }}>
      <div style={{ fontFamily: FONTE, color: COR.branco, fontSize: 80, fontWeight: 700 }}>Tudo em um só lugar</div>
      <div style={{ fontFamily: FONTE, color: COR.claro, fontSize: 36, marginTop: 14 }}>BedPanel · BedChat · BedBridge</div>
    </AbsoluteFill>
  );
};

const Aviso: React.FC = () => (
  <div style={{ position: "absolute", bottom: 36, left: 0, right: 0, textAlign: "center", fontFamily: FONTE, fontSize: 26, color: COR.claro, opacity: 0.8 }}>
    Animação ilustrativa — não é uma captura do jogo
  </div>
);

export const Amostra: React.FC = () => (
  <AbsoluteFill>
    <Fundo />
    <Sequence from={0} durationInFrames={90}><Abertura /></Sequence>
    <Sequence from={80} durationInFrames={135}><Menu /></Sequence>
    <Sequence from={205} durationInFrames={95}><Fecho /></Sequence>
    <Aviso />
  </AbsoluteFill>
);
