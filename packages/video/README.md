# @repo/video

Video adapters for the `@repo/core` components, and the scene compositor.

- Each adapter computes `progress` from `useCurrentFrame()` (linear over the component's enter frames; core applies the curve). Same frame, same image.
- `SceneComposition` takes an already validated scene (`@repo/schema`) and builds one `<Sequence>` per timeline item, with the theme and the format's safe margins.
- Colors and fonts are injected as inline CSS variables (`themeStyle`); the app loads the fonts themselves (see `apps/studio`).

```tsx
import { SceneComposition } from "@repo/video";

<SceneComposition scene={scene} />;
```

```bash
pnpm --filter @repo/video test
```
