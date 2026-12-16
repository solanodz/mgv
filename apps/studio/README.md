# @repo/studio

Remotion project that turns a JSON scene (`scenes/*.json`) into video. The scene is validated with `@repo/schema` in `calculateMetadata`: if it's invalid, the render fails with the list of errors (field and what was expected). Size, fps and duration come from the scene.

```bash
pnpm --filter @repo/studio studio            # preview in Remotion Studio
pnpm --filter @repo/studio render            # scenes/title-reveal.json -> out/title-reveal.mp4
pnpm --filter @repo/studio render:vertical   # 9:16 -> out/title-reveal-vertical.mp4
pnpm --filter @repo/studio determinism       # frames 0, 30 and 59: identical across two runs
```

Another scene: `pnpm --filter @repo/studio exec remotion render src/index.ts Scene out/x.mp4 --props=path/scene.json`.

The first run downloads Chrome Headless Shell (Remotion does this). Fonts are copied from `@fontsource` to `public/fonts` before each command.
