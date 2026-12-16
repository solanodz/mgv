// Supported video formats and safe margins ("Safe margins" table in the brand guide).

export interface VideoFormat {
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  /** Safe margin in px: all text and logos go inside it. */
  readonly safe: { readonly x: number; readonly top: number; readonly bottom: number };
}

export const videoFormats = {
  "16:9": { width: 1920, height: 1080, fps: 30, safe: { x: 96, top: 54, bottom: 54 } },
  "9:16": { width: 1080, height: 1920, fps: 30, safe: { x: 64, top: 160, bottom: 240 } },
  "1:1": { width: 1080, height: 1080, fps: 30, safe: { x: 80, top: 80, bottom: 80 } },
} as const satisfies Record<string, VideoFormat>;

export type VideoFormatId = keyof typeof videoFormats;
