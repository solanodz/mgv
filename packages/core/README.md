# @repo/core

Pure visual components. Each one is a function of its props and `progress` (0 = hidden, 1 = complete): no `useState` to animate, no timers, no `Date.now()`, no randomness. The adapters add the animation (`@repo/web` with Motion, `@repo/video` with Remotion).

Each component has variants built with distinct techniques, not a generic fade. All follow the brand: `ease-out`, `ease-in-out` and `ease-drawer` curves, never `ease-in`; never `scale(0)`; only transform, opacity, filter and clip-path are animated.

| Component           | Variants                                     | Main technique                                                       |
| ------------------- | -------------------------------------------- | -------------------------------------------------------------------- |
| `TitleReveal`       | `blur` · `mask` · `scramble`                 | words that come into focus, letters from a mask, glyphs that resolve |
| `Subtitle`          | `plain` · `caption` · `shimmer`              | plate with words that light up, a sweeping shine                     |
| `Highlight`         | `marker` · `underline` · `circle`            | clip-path marker, hand-drawn strokes with stroke draw                |
| `Quote`             | `reading` · `stacked`                        | reading wave, avatar with circular reveal                            |
| `Counter`           | `odometer` · `count` (+ `size`)              | rolling digits, speed-based blur                                     |
| `Stat`              | `card` · `plain`                             | rolling number, drawn sparkline, signed delta                        |
| `BarChart`          | `vertical` · `horizontal`                    | bars in a wave, value riding the tip                                 |
| `CTA`               | `solid` · `outline` · `arrow` · `stateful`   | shine, drawn border, stroke with arrow, morph to loading and check   |
| `LogoReveal`        | `iris` · `stroke` · `cascade`                | iris, drawn wordmark, letters from the center                        |
| `Badge`             | `soft` · `solid` · `status`                  | pop without scale 0, ring that loads and confirms                    |
| `Card`              | `surface` · `outline` · `spotlight` · `tilt` | drawn icon, light with a virtual cursor, 3D settle with spring       |
| `CardGrid`          | `wave` · `deal`                              | diagonal wave, dealt from a deck with spring                         |
| `FeatureList`       | `check` · `numbered`                         | drawn check, rolling numbers joined by a line                        |
| `Timeline`          | `vertical` · `horizontal`                    | advancing line that lights up each node                              |
| `DeviceMockup`      | `laptop` · `phone`                           | lid that opens, 3D turn, interface that assembles                    |
| `CodeBlock`         | `typing` · `lines`                           | typing with a caret, sliding highlight                               |
| `Background`        | `grid` · `gradient` · `dots`                 | looping: light ring, blobs, diagonal band                            |
| `Transition`        | `wipe` · `iris` · `slats` · `fade`           | curtain that covers and uncovers (video only)                        |
| `LineChart`         | `area` · `line`                              | stroke with a head that reads the value, fill that follows           |
| `DonutChart`        | `donut` · `gauge`                            | single sweep with round caps, rolling center number                  |
| `ActivityGrid`      | `wave` · `timeline`                          | diagonal wave, or days that light up and raise the total             |
| `Marquee`           | `words` · `logos`                            | looping linear strip with faded edges                                |
| `ChatThread`        | `bubbles` · `minimal`                        | typing indicator that grows into the bubble                          |
| `TaskList`          | `card` · `plain`                             | active task with shine and arc, drawn check, strikethrough           |
| `Island`            | `inverse` · `surface`                        | pill that changes shape with spring and blurred crossfade            |
| `NotificationStack` | `stack` · `expand`                           | arrivals that push the stack down; opens into a list with spring     |
| `PromptInput`       | `send` · `think`                             | typing, press, send with a check or an orbiting arc                  |
| `Tabs`              | `pill` · `underline`                         | a single indicator that slides with spring                           |
| `Progress`          | `bar` · `ring` · `steps`                     | ease-in-out fill, % riding the tip                                   |
| `CodeInput`         | `boxes` · `line`                             | jumping focus, falling characters, verified with a check             |
| `ToggleList`        | `switch` · `checkbox`                        | settings that turn on one by one                                     |
| `CommandPalette`    | `filter` · `browse`                          | search that dims non-matches, sliding highlight                      |
| `Terminal`          | `window` · `bare`                            | typed commands, output with a spinner, success with a check          |
| `DiffView`          | `marked` · `inline`                          | + and − with a drawn strikethrough; new lines replace in place       |
| `CursorPath`        | `row` · `grid`                               | ease-in-out arc cursor, click with a ripple                          |
| `Pricing`           | `toggle` · `static`                          | monthly/yearly switch and rolling prices                             |
| `AvatarStack`       | `stack` · `spread`                           | spring avatars and a counter                                         |
| `Rating`            | `stars` · `bars`                             | stars filled with clip, rolling number                               |
| `FunnelChart`       | `bars` · `centered`                          | scaleX bars and conversion %                                         |
| `Burst`             | `confetti` · `sparks`                        | particles with pure, seeded physics                                  |
| `SwipeDeck`         | `swipe` · `cycle`                            | deck: swipe aside or rotate to the back                              |
| `ChromaticText`     | `chromatic` · `mono`                         | word that rotates behind a color band (looping)                      |
| `DotGlobe`          | —                                            | SVG dot sphere from a drawn land mask, arcs along great circles      |
| `RequestFilter`     | —                                            | seeded requests cross stages; some are stopped, a counter lights up  |
| `ChaosToCalm`       | —                                            | seeded jitter on incident cards, then an accent panel wipes in       |

Utilities:

- `cubicBezier` and `staggeredProgress`.
- `fx`: `springAt` and `springProgress` (analytic, stateless spring), seeded `random`, `drawStroke`, `clipInset`, `clipCircle`, `waveProgress`, `rollSlots`.
- `RollingText`, for any text with rolling digits.

You can see them all in `apps/docs`, at `/lab`, with a `progress` control.

Requires `@repo/tokens/tokens.css` loaded (the styles use its variables).

```bash
pnpm --filter @repo/core test   # frames 0, middle and end (snapshots) + determinism
```
