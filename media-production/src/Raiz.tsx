import { Composition } from "remotion";
import { Amostra } from "./Amostra";
import { Gerador } from "./Gerador";
import { FPS, totalFrames } from "./tipos";
import { VIDEOS } from "./serie";

export { VIDEOS };

export const Raiz: React.FC = () => (
  <>
    <Composition id="Amostra" component={Amostra} durationInFrames={300} fps={30} width={1920} height={1080} />
    {VIDEOS.map((v) => (
      <Composition key={v.id} id={v.id} component={Gerador} defaultProps={{ video: v }} durationInFrames={totalFrames(v)} fps={FPS} width={1920} height={1080} />
    ))}
  </>
);
