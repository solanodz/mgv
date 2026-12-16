# @repo/docs

The mgv landing page (Next.js and Tailwind v4 with the `@repo/tokens` theme).

```bash
pnpm --filter @repo/docs dev   # http://localhost:3000
```

Everything lives in `app/_landing`. The page explains how the tool works today: a film made only from a page's own material, held to the checks, approved by a person.

## Rules

- Every number on the page is read from the code. No made-up stats.
- The refusals shown are real: the film checks run on this page's own words and colors at build time.
- Demos only run while they are on screen, and rest on a finished state with reduced motion.
- Black, white and gray, with the terminal's red as the one accent, in small details only.

## The mark

`logo.tsx` is the dither loader on a 6×6 grid. At rest the light rises from the bottom; in the nav it turns like the loader. Its lit cells are scattered by a fixed seed in the terminal's blue, red and green and the lowest left in ink. `app/icon.svg` is made from the same cells (`logo-cells.ts`).
