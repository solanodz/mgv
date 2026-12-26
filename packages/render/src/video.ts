import { renderMedia, selectComposition } from "@remotion/renderer";
import { cancelOf, stoppable } from "./cancel.js";
import { onPort } from "./port.js";
import { chromiumOptions } from "./sheet.js";

export type VideoOptions = {
  /** A Remotion bundle: a folder from `bundle()` or a URL. */
  serveUrl: string;
  /** The scene or storyboard, as written. */
  input: Record<string, unknown>;
  /** The MP4 to write. */
  out: string;
  /** More input props for the bundle, such as runtime brands. */
  extra?: Record<string, unknown>;
  onProgress?: (progress: number) => void;
  /**
   * A draft: the whole film at half size and heavy compression, several times faster to make.
   * Enough to watch it move and ask for changes; not what is delivered.
   */
  draft?: boolean;
  /** The composition, when the input doesn't say: "Code" for a film written as code. */
  composition?: string;
  /** What the film's page logs while it renders. */
  onLog?: (text: string) => void;
  signal?: AbortSignal | undefined;
};

/** Half the frame each way: a quarter of the pixels to draw and to encode. */
export const DRAFT_SCALE = 0.5;

/** Renders the scene to an H.264 MP4: in full quality, or as a draft. */
export function renderVideo(o: VideoOptions): Promise<void> {
  return stoppable(o.signal, () => render(o));
}

async function render({
  serveUrl,
  input,
  out,
  extra = {},
  onProgress,
  draft = false,
  composition: id_,
  onLog,
  signal,
}: VideoOptions): Promise<void> {
  const inputProps = { ...input, ...extra };
  const id = id_ ?? (input.kind === "film" ? "Film" : "Scene");
  const composition = await onPort((port) => selectComposition({ port, serveUrl, id, inputProps }));
  await onPort((port) =>
    renderMedia({
      port,
      composition,
      serveUrl,
      inputProps,
      // As the stills are: without it a 3-D scene is drawn by the processor, several times slower.
      chromiumOptions,
      codec: "h264",
      outputLocation: out,
      ...cancelOf(signal),
      ...(onLog && {
        onBrowserLog: (log: { text: string }) => {
          onLog(log.text);
        },
      }),
      ...(draft && {
        scale: DRAFT_SCALE,
        crf: 30,
        x264Preset: "veryfast" as const,
        jpegQuality: 70,
        // A key frame every third of a second: the Look page loops stretches of it, and a seek
        // lands at once.
        gopSize: 10,
      }),
      ...(onProgress && {
        onProgress: (p: { progress: number }) => {
          onProgress(p.progress);
        },
      }),
    }),
  );
}
