"use client";
import { Player, Thumbnail, type PlayerRef } from "@remotion/player";
import { PointFilm, type FilmProps } from "./point-film";
import { FPS, H, W } from "./point-plan";

/** The film, playing. It loads when the section is near, apart from the page. */
export function FilmPlayer({
  film,
  onReady,
}: {
  film: FilmProps;
  onReady: (player: PlayerRef | null) => void;
}) {
  return (
    <Player
      ref={onReady}
      component={PointFilm}
      inputProps={film}
      durationInFrames={film.plan[film.plan.length - 1]?.to ?? 1}
      compositionWidth={W}
      compositionHeight={H}
      fps={FPS}
      loop
      controls={false}
      clickToPlay={false}
      doubleClickToFullscreen={false}
      spaceKeyToPlayOrPause={false}
      browserMediaControlsBehavior={{ mode: "do-nothing" }}
      numberOfSharedAudioTags={0}
      acknowledgeRemotionLicense
      style={{ width: "100%", height: "100%" }}
    />
  );
}

/** A still of a scene, drawn from the film as it is in this draft. */
export function Still({ film, frame }: { film: FilmProps; frame: number }) {
  return (
    <Thumbnail
      component={PointFilm}
      inputProps={film}
      durationInFrames={film.plan[film.plan.length - 1]?.to ?? 1}
      frameToDisplay={frame}
      compositionWidth={W}
      compositionHeight={H}
      fps={FPS}
      style={{ width: "100%", height: "100%" }}
    />
  );
}
