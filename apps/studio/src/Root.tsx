import {
  filmSize,
  filmTimeline,
  formatErrors,
  sceneAssets,
  validateFilm,
  type Film,
  sceneDuration,
  validateScene,
  type Scene,
  type SceneError,
  type SceneInput,
} from "@repo/schema";
import { videoFormats } from "@repo/tokens";
import { CodeComposition, codeMetadata, FilmComposition, SceneComposition } from "@repo/video";
import { Composition, getInputProps, staticFile, type CalculateMetadataFunction } from "remotion";
import example from "../../../scenes/promo.json";
import { RUNTIME_BRANDS } from "./fonts";

type Props = SceneInput & Record<string, unknown>;

/** Checks that every referenced file exists in public/ (runs in the render browser). */
async function missingAssets(scene: Scene): Promise<SceneError[]> {
  const checks = await Promise.all(
    sceneAssets(scene).map(async ({ path, src }) => {
      const res = await fetch(staticFile(src), { method: "HEAD" });
      return res.ok ? null : { path, message: `File public/${src} does not exist.` };
    }),
  );
  return checks.filter((c): c is SceneError => c !== null);
}

/** Validates the scene (composition props) and derives size, fps and duration. */
const calculateMetadata: CalculateMetadataFunction<Props> = async ({ props }) => {
  // Remotion merges defaultProps with the input props; if a scene arrives (--props or
  // inputProps), use it alone: otherwise a shot-based scene would inherit the example's timeline.
  // `brands` and `inspect` ride along with the scene; they aren't part of it.
  const input = Object.fromEntries(
    Object.entries(getInputProps()).filter(([k]) => k !== RUNTIME_BRANDS && k !== "inspect"),
  );
  const r = validateScene(Object.keys(input).length > 0 ? input : props);
  if (!r.ok) throw new Error(`Invalid scene:\n${formatErrors(r.errors)}`);
  const missing = await missingAssets(r.scene);
  if (missing.length > 0) throw new Error(`Missing files:\n${formatErrors(missing)}`);
  const { width, height } = videoFormats[r.scene.format];
  return {
    durationInFrames: sceneDuration(r.scene),
    fps: r.scene.fps,
    width,
    height,
    props: r.scene,
  };
};

/** After calculateMetadata the props are already the validated scene, with defaults. */
/** `inspect: true` in the input props (contact sheet only) mounts the geometric checks. */
const SceneVideo = (props: Props) => (
  <SceneComposition scene={props as Scene} inspect={getInputProps().inspect === true} />
);

/** A film: made from a page's extraction, served at public/films/<reference>/. */
const filmMetadata: CalculateMetadataFunction<Record<string, unknown>> = ({ props }) => {
  const input = Object.fromEntries(
    Object.entries(getInputProps()).filter(
      ([k]) => k !== "inspect" && k !== "music" && k !== "sketch",
    ),
  );
  // A sketch rides in as a film with `sketch: true` beside it: one or two scenes, a few seconds.
  const r = validateFilm(
    Object.keys(input).length > 0 ? input : props,
    undefined,
    getInputProps().sketch === true ? "sketch" : "film",
  );
  if (!r.ok) throw new Error(`Invalid film:\n${formatErrors(r.errors)}`);
  return {
    durationInFrames: filmTimeline(r.film).duration,
    fps: r.film.fps,
    ...filmSize(r.film),
    props: r.film,
  };
};

const FilmVideo = (props: Record<string, unknown>) => (
  <FilmComposition
    film={props as Film}
    inspect={getInputProps().inspect === true}
    music={
      typeof getInputProps().music === "string" ? (getInputProps().music as string) : undefined
    }
  />
);

export function Root() {
  return (
    <>
      <Composition
        id="Film"
        component={FilmVideo}
        defaultProps={{}}
        calculateMetadata={filmMetadata}
        durationInFrames={60}
        fps={30}
        width={1920}
        height={1080}
      />
      {/* A film written as code: its compiled module is loaded from public/ (see @repo/video's code.tsx). */}
      <Composition
        id="Code"
        component={CodeComposition}
        defaultProps={{ code: "" }}
        calculateMetadata={codeMetadata}
        durationInFrames={60}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="Scene"
        component={SceneVideo}
        defaultProps={example as Props}
        calculateMetadata={calculateMetadata}
        durationInFrames={60}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
}
