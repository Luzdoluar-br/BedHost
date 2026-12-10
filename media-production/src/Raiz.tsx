import { Composition } from "remotion";
import { Amostra } from "./Amostra";
import { Gerador } from "./Gerador";
import { FPS, totalFrames, type VideoDef } from "./tipos";
import { bedpanel } from "./videos/bedpanel";
import { bedchat } from "./videos/bedchat";
import { bedbridge } from "./videos/bedbridge";
import { bednet } from "./videos/bednet";

export const VIDEOS: VideoDef[] = [bedpanel, bedchat, bedbridge, bednet];

export const Raiz: React.FC = () => (
  <>
    <Composition id="Amostra" component={Amostra} durationInFrames={300} fps={30} width={1920} height={1080} />
    {VIDEOS.map((v) => (
      <Composition key={v.id} id={v.id} component={Gerador} defaultProps={{ video: v }} durationInFrames={totalFrames(v)} fps={FPS} width={1920} height={1080} />
    ))}
  </>
);
