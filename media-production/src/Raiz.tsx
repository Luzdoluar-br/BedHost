import { Composition } from "remotion";
import { Amostra } from "./Amostra";
import { Video } from "./Video";
import { TOTAL_FRAMES, FPS } from "./roteiro";

export const Raiz: React.FC = () => (
  <>
    <Composition id="Amostra" component={Amostra} durationInFrames={300} fps={30} width={1920} height={1080} />
    <Composition id="Video" component={Video} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1920} height={1080} />
  </>
);
