import { Composition } from "remotion";
import { Amostra } from "./Amostra";

export const Raiz: React.FC = () => (
  <Composition id="Amostra" component={Amostra} durationInFrames={300} fps={30} width={1920} height={1080} />
);
