import { Audio } from "@remotion/media";
import { planScene, type PlannedItem, type Scene } from "@repo/schema";
import type { ReactElement } from "react";
import {
  AbsoluteFill,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Inspector } from "./inspect.js";
import { PlacedItem, ShotView } from "./shots.js";
import { themeStyle } from "./theme.js";

function BackgroundAudio({ audio, total }: { audio: NonNullable<Scene["audio"]>; total: number }) {
  const frame = useCurrentFrame();
  const volume =
    audio.volume *
    Math.min(
      interpolate(frame, [0, Math.max(1, audio.fadeInFrames)], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      }),
      interpolate(frame, [total - Math.max(1, audio.fadeOutFrames), total], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      }),
    );
  return <Audio src={staticFile(audio.src)} volume={volume} />;
}

/** Global layer: absolute frame inside its <Sequence>. */
function Layer({ planned, scene }: { planned: PlannedItem; scene: Scene }): ReactElement {
  const frame = useCurrentFrame();
  return <PlacedItem planned={{ ...planned, from: 0 }} scene={scene} frame={frame} />;
}

/**
 * Turns a validated scene into Remotion layers: the global `timeline` layers (and the
 * backgrounds that carry over between shots) below, and one <Sequence> per shot above, in order.
 */
export function SceneComposition({
  scene,
  inspect = false,
}: {
  scene: Scene;
  /** Contact sheet only: measure each frame and outline what the geometric checks find. */
  inspect?: boolean;
}): ReactElement {
  const { durationInFrames } = useVideoConfig();
  const plan = planScene(scene);
  return (
    <AbsoluteFill
      style={{
        ...themeStyle(scene.theme, scene.accent, scene.brand),
        background: "var(--bg)",
        color: "var(--text)",
      }}
    >
      {plan.layers.map((p, i) => (
        <Sequence
          key={`l${String(i)}`}
          from={p.from}
          durationInFrames={p.duration}
          name={p.item.component}
        >
          <Layer planned={p} scene={scene} />
        </Sequence>
      ))}
      {plan.shots.map((shot) => (
        <Sequence
          key={`s${String(shot.index)}`}
          from={shot.start}
          durationInFrames={shot.duration}
          name={`Shot ${String(shot.index + 1)}`}
        >
          <ShotView shot={shot} scene={scene} />
        </Sequence>
      ))}
      {scene.audio ? <BackgroundAudio audio={scene.audio} total={durationInFrames} /> : null}
      {inspect ? <Inspector scene={scene} /> : null}
    </AbsoluteFill>
  );
}
