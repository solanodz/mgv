# @repo/tokens

The library's design tokens. Every visual value (color, typography, spacing, radii, durations, curves, springs, video formats) comes from here; no component uses loose values.

## Source of truth

`tokens.json` is a copy of the brand guide's `project/tokens.json` (artifact "Animated Library"). To change a value, change it in the guide first and then copy the file here. Springs and video formats live in `src/springs.ts` and `src/video.ts`, because the guide's format has no families for them; they mirror its tables.

## Outputs

| Import                     | What it is                                                                                                                                                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@repo/tokens`             | Typed `tokens` object (`as const`): colors per theme, spacing, radii, `duration`/`stagger` as `{ ms, frames }` at 30 fps, `easing` as `[x1, y1, x2, y2]`, typography. Plus `springs`, `videoFormats` and `msToFrames`. |
| `@repo/tokens/tokens.css`  | CSS variables. Dark theme by default; light with `data-theme="light"`.                                                                                                                                                 |
| `@repo/tokens/theme.css`   | Tailwind CSS v4 theme. Replaces Tailwind's defaults: only brand utilities exist (`bg-surface`, `text-muted`, `rounded-lg`, `ease-out`, `text-h1`…). There is no `ease-in`.                                             |
| `@repo/tokens/tokens.json` | The raw source, for tools and agents.                                                                                                                                                                                  |

```css
@import "tailwindcss";
@import "@repo/tokens/tokens.css";
@import "@repo/tokens/theme.css";
```

Durations have no namespace in Tailwind v4: use them as variables, for example `duration-(--duration-fast)`.

```ts
import { tokens, springs } from "@repo/tokens";

// Motion
const transition = { duration: tokens.duration.base.ms / 1000, ease: tokens.easing.out };
// Remotion
spring({ frame, fps, config: springs.base });
```

## Commands

```bash
pnpm --filter @repo/tokens build      # generates src/generated, dist/*.css and compiles
pnpm --filter @repo/tokens test       # validation, AA contrast, frames, determinism
pnpm --filter @repo/tokens generate   # regenerates only
```

Tests fail if a text/background pair drops below AA in either theme, if `ease-in` shows up, or if frame conversions drift from the guide's table.

## Client brands

A brand is a file, `brands/<name>.json`. Only `color` is required; the rest makes the video look like the client instead of like us:

```json
{
  "color": "#ff6b35",
  "palette": { "light": { "bg": "#fffaf3", "text": "#14213d" } },
  "fonts": {
    "heading": { "family": "Instrument Serif", "weight": 400 },
    "text": { "family": "Inter" }
  },
  "radius": 20
}
```

- `color` is the accent. Its lightness moves until it reads at 4.5:1 on every surface; the hue stays.
- `palette` gives the background and ink of one theme or both. Surfaces, borders and muted text are derived from those two with the steps ours take; the theme that isn't given is derived from the one that is, in the brand's hues. Text, status and code colors move only as far as they need to read.
- `fonts.heading` sets titles, big numbers and the logo wordmark, at one weight. `fonts.text` sets everything else. Code stays in Geist Mono. Families come from Google Fonts: `pnpm --filter @repo/studio fonts` downloads them, filling a missing weight with the nearest one.
- `radius` is the card corner in px (ours is 12); every corner scales by it, and pills stay pills.

Generation derives and checks every brand and fails on a miss. A scene uses one with `"brand": "<name>"`. `brands/fieldnote.json` is a made-up sample with all four parts.
