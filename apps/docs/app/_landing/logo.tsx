import { MARK, MARK_BOX, MARK_ROUND } from "@repo/tokens";

const [x, y, width, height] = MARK_BOX;

/**
 * The Cutside mark, `://` and a play button, in the ink of the text around it. `height` is in pixels
 * and the width follows. Inside a `mark-run`, its pieces run forward one after another when the
 * pointer comes over (globals.css).
 */
export function Logo({ height: h = 16, className = "" }: { height?: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={(h * width) / height}
      height={h}
      viewBox={`${String(x)} ${String(y)} ${String(width)} ${String(height)}`}
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={MARK_ROUND * 2}
      strokeLinejoin="round"
      className={`block shrink-0 overflow-visible ${className}`}
    >
      {MARK.map((piece, i) => (
        <polygon
          key={i}
          points={piece.points.map((p) => p.join(",")).join(" ")}
          style={{ animationDelay: `${String(i * 40)}ms` }}
        />
      ))}
    </svg>
  );
}
