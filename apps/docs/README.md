# @repo/docs

The Cutside landing page (Next.js and Tailwind v4 with the `@repo/tokens` theme).

```bash
pnpm --filter @repo/docs dev   # http://localhost:3000
```

Everything lives in `app/_landing`. The page explains how the tool works today: a film made only from a page's own material, held to the checks, approved by a person.

## Rules

- Every number on the page is read from the code. No made-up stats.
- The refusals shown are real: the film checks run on this page's own words and colors at build time.
- Demos only run while they are on screen, and rest on a finished state with reduced motion.
- Black, white and gray, with the terminal's red as the one accent, in small details only. What the reader types or points at is the blue of the draft's notes.

## The wheel

`wheel.tsx` turns every thing of the flight on a wheel, and the one at the top says why it is there. The names and reasons are in `pieces.ts`, in the order a film is made. A thing added to `things.ts` needs its line there too.

The page shows no brands but its own.

## The mark

`logo.tsx` draws `://` and a play button: the end of an address that starts moving. It takes the ink of the text around it, and in the nav its pieces run forward when the pointer comes over. Its shapes live in `@repo/tokens` (`mark.ts`), which the installer draws in the terminal too. `app/icon.svg` is the same mark without the colon, which is lost at a tab's size; it follows the browser's light or dark.
