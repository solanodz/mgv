# @repo/schema

Zod schemas for each component's props (without `progress`, which the adapter provides), their metadata for agents, and the schema of the JSON scene that becomes a video.

```ts
import { validateScene } from "@repo/schema";

const r = validateScene(json);
if (!r.ok) console.log(r.errors); // [{ path: "timeline.0.props.text", message: "Max 8 words." }]
```

Scene: `format` (`16:9`, `9:16`, `1:1`), `fps` (30), `theme` (`dark`, `light`), optional `accent`, and `timeline`: a list of `{ component, from, duration?, props }`. Times are in frames; if `duration` is missing, the component's default is used. Errors come out in English with the exact field.

```bash
pnpm --filter @repo/schema test
```
