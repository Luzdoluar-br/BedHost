import { AbsoluteFill, Audio, Sequence, getStaticFiles, staticFile, useCurrentFrame, interpolate } from "remotion";
import { BLOCOS, FPS } from "./roteiro";
import { Abertura, Chat, Clas, Comunidade, Economia, Fecho, Limites, Modulos, Painel } from "./cenas";
import { COR, FONTE } from "./tema";

const CENAS: Record<string, React.FC> = { abertura: Abertura, painel: Painel, chat: Chat, economia: Economia, clas: Clas, comunidade: Comunidade, modulos: Modulos, limites: Limites, fecho: Fecho };

const Fundo: React.FC<{ total: number }> = ({ total }) => {
  const f = useCurrentFrame();
  const g = interpolate(f, [0, total], [160, 200]);
  return <AbsoluteFill style={{ background: `linear-gradient(${g}deg, ${COR.marinho}, ${COR.marinho2})` }} />;
};

const Legenda: React.FC<{ texto: string }> = ({ texto }) => (
  <div style={{ position: "absolute", bottom: 80, left: 160, right: 160, textAlign: "center", fontFamily: FONTE, fontSize: 36, color: COR.branco, background: "rgba(0,0,0,0.45)", borderRadius: 12, padding: "14px 24px" }}>{texto}</div>
);

export const Video: React.FC = () => {
  let inicio = 0;
  const total = BLOCOS.reduce((s, b) => s + b.segundos * FPS, 0);
  const arquivos = getStaticFiles().map((a) => a.name);
  return (
    <AbsoluteFill>
      <Fundo total={total} />
      {arquivos.includes("musica.ogg") && <Audio src={staticFile("musica.ogg")} volume={0.25} loop />}
      {arquivos.includes("locucao.mp3") && <Audio src={staticFile("locucao.mp3")} />}
      {BLOCOS.map((b) => {
        const dur = b.segundos * FPS;
        const Cena = CENAS[b.id]!;
        const de = inicio;
        inicio += dur;
        return (
          <Sequence key={b.id} from={de} durationInFrames={dur} name={b.id}>
            <Cena />
            <Legenda texto={b.legenda} />
          </Sequence>
        );
      })}
      <div style={{ position: "absolute", bottom: 28, left: 0, right: 0, textAlign: "center", fontFamily: FONTE, fontSize: 24, color: COR.claro, opacity: 0.75 }}>Animação ilustrativa — não é uma captura do jogo</div>
    </AbsoluteFill>
  );
};
