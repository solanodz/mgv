import type { ReactNode } from "react";

/** The colors a line carries, in the order each layer joins the film: page, person, rules. */
const strands = ["var(--layer-page)", "var(--layer-person)", "var(--layer-rules)"];

type Way = "right" | "down" | "left";
const hidden: Record<Way, string> = {
  right: "inset(-12px 100% -12px 0)",
  down: "inset(0 -12px 100% -12px)",
  left: "inset(-12px 0 -12px 100%)",
};

/** Draws a line along its way, once, when its turn comes: that is what says which way it goes. */
function Drawn({
  on,
  way,
  delay,
  className,
  children,
}: {
  on: boolean;
  way: Way;
  delay: number;
  className: string;
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute transition-[clip-path] duration-500 ease-in-out motion-reduce:transition-none ${className}`}
      style={{ clipPath: on ? "inset(-12px)" : hidden[way], transitionDelay: `${String(delay)}ms` }}
    >
      {children}
    </div>
  );
}

function Straight({ carries, down = false }: { carries: number; down?: boolean }) {
  return (
    <div className={`flex size-full justify-center ${down ? "" : "flex-col"}`}>
      {strands.slice(0, carries).map((c) => (
        <span
          key={c}
          className={down ? "h-full w-[3px]" : "h-[3px] w-full"}
          style={{ background: c }}
        />
      ))}
    </div>
  );
}

/**
 * Out of a card's foot, back along the gap, and into the first card of the next row. Its two
 * colors touch all the way: the one inside the first turn is outside the second.
 */
function Back() {
  const lines = [
    {
      color: strands[0],
      from: { top: 0, right: 0, height: 24, borderBottomRightRadius: 15 },
      to: { top: 21, left: -3, height: 27, borderTopLeftRadius: 18 },
    },
    {
      color: strands[1],
      from: { top: 0, right: -3, height: 27, borderBottomRightRadius: 18 },
      to: { top: 24, left: 0, height: 24, borderTopLeftRadius: 15 },
    },
  ];
  return lines.map((l) => (
    <span key={l.color} style={{ color: l.color }}>
      <span className="absolute left-1/2 border-r-3 border-b-3 border-current" style={l.from} />
      <span className="absolute right-1/2 border-t-3 border-l-3 border-current" style={l.to} />
    </span>
  ));
}

/** From step `i` of the flow to the next. On phones the steps are stacked and it runs down. */
export function FlowLine({ i, on }: { i: 0 | 1 | 2; on: boolean }) {
  const delay = 150 + i * 400;
  const carries = i + 1;
  return (
    <>
      <Drawn
        on={on}
        way="down"
        delay={delay}
        className="inset-x-0 top-full mx-auto h-12 w-6 lg:hidden"
      >
        <Straight carries={carries} down />
      </Drawn>
      {i === 1 ? (
        <Drawn
          on={on}
          way="left"
          delay={delay}
          className="top-full right-1/2 h-12 w-[calc(200%+6rem)] max-lg:hidden"
        >
          <Back />
        </Drawn>
      ) : (
        <Drawn
          on={on}
          way="right"
          delay={delay}
          className="inset-y-0 left-full my-auto h-6 w-12 max-lg:hidden"
        >
          <Straight carries={carries} />
        </Drawn>
      )}
    </>
  );
}
