# @repo/web

Web adapters for the `@repo/core` components. They drive `progress` with Motion; the component knows nothing about the animation.

```tsx
import { TitleReveal } from "@repo/web";

<TitleReveal text="Custom software" />                              // enters when seen (once)
<TitleReveal text="Custom software" trigger="mount" delayMs={200} />
<TitleReveal text="Custom software" trigger="controlled" progress={0.5} />
```

| Prop       | Values                          | Default  |
| ---------- | ------------------------------- | -------- |
| `trigger`  | `inView`, `mount`, `controlled` | `inView` |
| `progress` | 0..1, only with `controlled`    | —        |
| `delayMs`  | ms before starting              | 0        |

Plus the component's props (`text`, `align`, `tone`, `as`).

- Progress advances linearly over the component's duration (TitleReveal: 1500 ms = 45 frames); core applies the `ease-out` curve. That way the web and the MP4 match frame for frame.
- With `prefers-reduced-motion` the content appears directly in its final state.
- `hover` doesn't apply to TitleReveal; it gets added with the first component that needs it.
- Requires `motion` and `@repo/tokens/tokens.css` to be loaded.
