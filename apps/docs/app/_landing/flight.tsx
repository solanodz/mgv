"use client";
import {
  animate,
  motion,
  motionValue,
  useScroll,
  useSpring,
  useTransform,
  type MotionStyle,
  type MotionValue,
} from "motion/react";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent as Press,
  type ReactNode,
  type RefObject,
} from "react";
import { agents, Mark } from "./mark";
import { pageWords } from "./product";
import { useTheme } from "./theme-toggle";
import { placed, seen, things, type Drawing, type Frame, type Hand, type Thing } from "./things";
import { Action, Arrow } from "./ui";
import { useReduced } from "./use-reduced";
import { WatchFilm } from "./watch-film";

/**
 * The top of the page as one camera move: the reader's scroll flies them through the title, past
 * what a page is made of and the three things there are to know, and into a white frame, which is the ground of
 * the next section. Each thing hands on to the next without a cut, as the films do.
 */

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 before `from`, 1 after `to`, and soft at both ends. */
const soft = (x: number, from: number, to: number) => {
  const k = clamp((x - from) / (to - from));
  return k * k * (3 - 2 * k);
};

const steps = [
  { say: ["Your page", "goes in."], text: "Its words, type, colors and components. Nothing else." },
  {
    say: ["You", "direct it."],
    text: "What it says, its story, how each beat moves. You see two or three ways and pick one.",
  },
  {
    say: ["Your agent", "builds it."],
    text: "In code, with every frame measured. Nothing renders in full until your yes.",
  },
] as const;
/** The camera's last stop: the white frame, whole. */
const END = steps.length + 1;
/** How much scroll there is from one stop to the next. */
const LEG = 95;

type Scene = {
  /** Where the camera is, in stops: 0 is the title. */
  cam: MotionValue<number>;
  stage: RefObject<HTMLDivElement | null>;
  reduce: boolean;
  /** Only a mouse drags: a finger has to be able to scroll the page. */
  mouse: boolean;
};
const SceneContext = createContext<Scene | null>(null);
const useScene = () => {
  const scene = use(SceneContext);
  if (!scene) throw new Error("This only works inside the flight");
  return scene;
};

/**
 * Something with a place in the shot. It is laid out by CSS where it has to be at its own stop,
 * and moves from and to the middle of the screen as the camera goes by.
 */
function Fly({
  at,
  depth,
  className,
  style,
  children,
}: {
  at: number;
  depth: number;
  className?: string;
  style?: Pick<MotionStyle, "left" | "top">;
  children: ReactNode;
}) {
  const { cam, stage, reduce } = useScene();
  const ref = useRef<HTMLDivElement>(null);
  /** From the middle of the screen to its own middle, in px. */
  const [place] = useState(() => motionValue({ x: 0, y: 0 }));

  // After the stage, which is further out, has its own element.
  useEffect(() => {
    const el = ref.current;
    const root = stage.current;
    if (!el || !root) return;
    const measure = () => {
      let x = el.offsetWidth / 2 - root.clientWidth / 2;
      let y = el.offsetHeight / 2 - root.clientHeight / 2;
      let up: HTMLElement | null = el;
      while (up && up !== root) {
        x += up.offsetLeft;
        y += up.offsetTop;
        up = up.offsetParent as HTMLElement | null;
      }
      place.set({ x, y });
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(root);
    watch.observe(el);
    return () => {
      watch.disconnect();
    };
  }, [place, stage]);

  const scale = useTransform(() => {
    const c = cam.get();
    if (reduce) return c === at ? 1 : 0;
    return seen(c, at, depth);
  });
  const transform = useTransform(() => {
    const k = scale.get();
    const { x, y } = place.get();
    if (k === 1) return "none";
    return `translate(${(x * (k - 1)).toFixed(2)}px, ${(y * (k - 1)).toFixed(2)}px) scale(${k.toFixed(4)})`;
  });
  const opacity = useTransform(() => {
    const k = scale.get();
    return soft(k, 0.46, 0.78) * (1 - soft(k, 1.5, 2.5));
  });
  const visibility = useTransform(() => (opacity.get() < 0.004 ? "hidden" : "visible"));

  return (
    <motion.div
      ref={ref}
      className={className}
      style={{ ...style, transform, opacity, visibility }}
    >
      {children}
    </motion.div>
  );
}

/** What can be picked up and left somewhere else, the way the pieces of a draft can. */
function Loose({ children }: { children: ReactNode }) {
  const { mouse, reduce, stage } = useScene();
  return (
    <motion.div
      drag={mouse}
      // However hard it is thrown, it stays where it can be picked up again.
      dragConstraints={stage}
      dragElastic={0.12}
      dragMomentum={!reduce}
      dragTransition={{ power: 0.18, timeConstant: 220 }}
      whileDrag={{ scale: reduce ? 1 : 1.03 }}
      transition={{ type: "spring", stiffness: 420, damping: 34 }}
      className={mouse ? "pick" : ""}
    >
      {children}
    </motion.div>
  );
}

/** A line of type, each word at its own depth: they part as the camera goes through them. */
function Words({ at, children }: { at: number; children: string }) {
  return children.split(" ").map((word, i) => (
    <Fly key={i} at={at} depth={i % 2 ? 0.58 : 0.61} className="inline-block">
      {at === 0 ? (
        <Loose>
          <span className="hero-line">
            <span className="hero-word" style={{ animationDelay: `${String(80 + i * 70)}ms` }}>
              {word}
            </span>
          </span>
        </Loose>
      ) : (
        word
      )}
    </Fly>
  ));
}

const untouched: Hand = { x: 0, y: 0, size: 1 };
/** How small and how large a hand can make something. */
const SMALL = 0.5;
const LARGE = 2.2;
const fit = (size: number) => Math.min(LARGE, Math.max(SMALL, size));
const grips = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

/**
 * What a hand takes hold of to move and resize one of the things, with the corners the draft's own
 * tool has: the thing itself is in the canvas, and goes where this says.
 */
function Hold({
  thing,
  frame,
  hand,
  shown,
  onTouch,
}: {
  thing: Thing;
  frame: Frame;
  hand: MotionValue<Hand>;
  /** Whether it shows its corners by itself, to say that it has them. */
  shown: boolean;
  onTouch: () => void;
}) {
  const { cam, stage, reduce } = useScene();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [screen] = useState(() => motionValue({ w: 0, h: 0 }));
  useEffect(() => {
    const root = stage.current;
    if (!root) return;
    const watch = new ResizeObserver(() => {
      screen.set({ w: root.clientWidth, h: root.clientHeight });
    });
    watch.observe(root);
    return () => {
      watch.disconnect();
    };
  }, [screen, stage]);

  /** Its box, from the middle of the screen, as it looks from where the camera is. */
  const box = (now: Hand) => {
    const { w, h } = screen.get();
    const at = placed(thing, w, h, cam.get(), now);
    if (!at) return null;
    const wide = at.w * at.zoom;
    return {
      zoom: at.zoom,
      x: at.x * at.zoom + frame.x * wide,
      y: at.y * at.zoom + frame.y * wide,
      w: frame.w * wide,
      h: frame.h * wide,
    };
  };
  const here = useTransform(() => {
    const b = Math.abs(cam.get() - thing.stop) < 0.3 ? box(hand.get()) : null;
    return b && b.w > 0 ? b : null;
  });
  const display = useTransform(() => (here.get() ? "block" : "none"));
  const width = useTransform(() => here.get()?.w ?? 0);
  const height = useTransform(() => here.get()?.h ?? 0);
  const transform = useTransform(() => {
    const b = here.get();
    return b
      ? `translate(${(b.x - b.w / 2).toFixed(1)}px, ${(b.y - b.h / 2).toFixed(1)}px)`
      : "none";
  });

  const go = useRef<{ stop: () => void } | null>(null);
  /** Goes there with a spring, or at once for who asked for less motion. */
  const send = (to: Hand) => {
    go.current?.stop();
    if (reduce) {
      hand.set(to);
      return;
    }
    const from = hand.get();
    go.current = animate(0, 1, {
      type: "spring",
      stiffness: 260,
      damping: 24,
      onUpdate: (k) => {
        hand.set({
          x: mix(from.x, to.x, k),
          y: mix(from.y, to.y, k),
          size: mix(from.size, to.size, k),
        });
      },
    });
  };
  /** The same, but with its middle still on the screen: it can always be caught again. */
  const kept = (to: Hand): Hand => {
    const b = box(to);
    const { w, h } = screen.get();
    if (!b) return to;
    const over = (at: number, half: number) => Math.max(-half, Math.min(half, at)) - at;
    return {
      ...to,
      x: to.x + over(b.x, w / 2 - 24) / b.zoom,
      y: to.y + over(b.y, h / 2 - 24) / b.zoom,
    };
  };

  /** Follows the hand until it lets go, from anywhere on the page. */
  const follow = (e: Press, move: (dx: number, dy: number) => Hand) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    onTouch();
    go.current?.stop();
    ref.current?.focus({ preventScroll: true, focusVisible: false });
    const el = e.currentTarget;
    const [x, y] = [e.clientX, e.clientY];
    el.setPointerCapture(e.pointerId);
    setBusy(true);
    const track = (ev: Event) => {
      const p = ev as PointerEvent;
      hand.set(kept(move(p.clientX - x, p.clientY - y)));
    };
    const end = () => {
      el.removeEventListener("pointermove", track);
      el.removeEventListener("lostpointercapture", end);
      setBusy(false);
    };
    el.addEventListener("pointermove", track);
    el.addEventListener("lostpointercapture", end);
  };
  const carry = (e: Press) => {
    const from = hand.get();
    const zoom = box(from)?.zoom ?? 1;
    follow(e, (dx, dy) => ({ ...from, x: from.x + dx / zoom, y: from.y + dy / zoom }));
  };
  const pull = (e: Press, [gx, gy]: readonly [number, number]) => {
    const from = hand.get();
    const b = box(from);
    if (!b) return;
    follow(e, (dx, dy) => {
      // Along the diagonal of its box, and the corner across from it stays where it is.
      const k = 1 + (dx * gx * b.w + dy * gy * b.h) / (b.w ** 2 + b.h ** 2);
      const size = fit(from.size * k);
      const grown = box({ ...from, size });
      if (!grown) return from;
      return {
        size,
        x: from.x + (b.x + (gx * (grown.w - b.w)) / 2 - grown.x) / b.zoom,
        y: from.y + (b.y + (gy * (grown.h - b.h)) / 2 - grown.y) / b.zoom,
      };
    });
  };
  const keys = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const now = hand.get();
    const far = e.shiftKey ? 48 : 16;
    const to: Partial<Record<string, Hand>> = {
      ArrowLeft: { ...now, x: now.x - far },
      ArrowRight: { ...now, x: now.x + far },
      ArrowUp: { ...now, y: now.y - far },
      ArrowDown: { ...now, y: now.y + far },
      "+": { ...now, size: fit(now.size * 1.1) },
      "=": { ...now, size: fit(now.size * 1.1) },
      "-": { ...now, size: fit(now.size / 1.1) },
      _: { ...now, size: fit(now.size / 1.1) },
      Escape: untouched,
    };
    const next = to[e.key];
    if (!next) return;
    e.preventDefault();
    onTouch();
    // A held key repeats faster than a spring settles.
    if (e.key === "Escape") send(untouched);
    else {
      go.current?.stop();
      hand.set(kept(next));
    }
  };

  return (
    <motion.div
      ref={ref}
      // Every key is its own while it has the focus, so readers hand them over.
      role="application"
      aria-roledescription="movable object"
      aria-label={thing.name}
      aria-describedby="hold-keys"
      // The title's are on the way of the Tab key; the rest only come with the scroll.
      tabIndex={thing.stop === 0 ? 0 : -1}
      className={`hold ${busy ? "is-busy" : ""} ${shown ? "is-shown" : ""}`}
      style={{ display, width, height, transform }}
      onPointerDown={carry}
      onDoubleClick={() => {
        send(untouched);
      }}
      onKeyDown={keys}
    >
      {grips.map((g) => (
        <i
          key={g.join()}
          onPointerDown={(e) => {
            pull(e, g);
          }}
        />
      ))}
    </motion.div>
  );
}

/** The one that shows its corners once, a moment after the title is there. */
const HINT = things.findIndex((t) => t.make === "letters");

/** The things of the flight, drawn behind its words. They load after the page is usable. */
function Things({ hands, onReady }: { hands: MotionValue<Hand>[]; onReady: (f: Frame[]) => void }) {
  const { cam, stage, reduce } = useScene();
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  const dress = useRef<() => void>(() => undefined);

  useEffect(() => {
    const el = canvas.current;
    const root = stage.current;
    if (!el || !root) return;
    let gone = false;
    let stop: () => void = () => undefined;
    void import("./scene").then(({ flightScene }) => {
      if (gone) return;
      let scene: Drawing;
      try {
        scene = flightScene(el);
      } catch {
        // No WebGL: the words fly by themselves.
        return;
      }
      let frame = 0;
      let inView = true;
      let pointer: { x: number; y: number } | null = null;
      const draw = () => {
        scene.draw(
          {
            cam: cam.get(),
            time: reduce ? 0 : performance.now() / 1000,
            pointer,
            hand: (i) => hands[i]?.get() ?? untouched,
          },
          reduce,
        );
      };
      const loop = () => {
        draw();
        frame = inView && !reduce ? requestAnimationFrame(loop) : 0;
      };
      dress.current = () => {
        scene.dress(document.documentElement.dataset.theme === "light");
        if (reduce) draw();
      };
      dress.current();
      const fit = new ResizeObserver(() => {
        scene.size(root.clientWidth, root.clientHeight);
        draw();
      });
      fit.observe(root);
      const watch = new IntersectionObserver(([e]) => {
        inView = e?.isIntersecting ?? true;
        if (inView && !frame) loop();
      });
      watch.observe(root);
      const move = (e: PointerEvent) => {
        const at = root.getBoundingClientRect();
        pointer = {
          x: ((e.clientX - at.left) / at.width) * 2 - 1,
          y: ((e.clientY - at.top) / at.height) * 2 - 1,
        };
        if (reduce) draw();
      };
      // A finger that leaves the screen is no longer anywhere; a mouse always is.
      const leave = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") pointer = null;
      };
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointerdown", move, { passive: true });
      window.addEventListener("pointerup", leave, { passive: true });
      window.addEventListener("pointercancel", leave, { passive: true });
      // Still, it is drawn only when the page moves or a hand moves one of them.
      const offs = reduce
        ? [cam.on("change", draw), ...hands.map((h) => h.on("change", draw))]
        : [];
      onReady(scene.frames);
      stop = () => {
        cancelAnimationFrame(frame);
        inView = false;
        fit.disconnect();
        watch.disconnect();
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerdown", move);
        window.removeEventListener("pointerup", leave);
        window.removeEventListener("pointercancel", leave);
        for (const off of offs) off();
        dress.current = () => undefined;
        scene.dispose();
      };
    });
    return () => {
      gone = true;
      stop();
    };
  }, [cam, hands, onReady, reduce, stage]);

  useEffect(() => {
    dress.current();
  }, [theme]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}

const MOUSE = "(hover: hover) and (pointer: fine)";
const onMouse = (cb: () => void) => {
  const mq = matchMedia(MOUSE);
  mq.addEventListener("change", cb);
  return () => {
    mq.removeEventListener("change", cb);
  };
};

const huge =
  "font-display font-bold tracking-[-0.045em] leading-[0.96] text-text flex flex-wrap justify-center gap-x-[0.22em]";

export function Flight() {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const reduce = useReduced();
  const [hands] = useState(() => things.map(() => motionValue(untouched)));
  /** The box of each thing, once they are drawn: without them there is nothing to take hold of. */
  const [frames, setFrames] = useState<Frame[]>([]);
  const [hint, setHint] = useState<"yet" | "on" | "over">("yet");
  const mouse = useSyncExternalStore(
    onMouse,
    () => matchMedia(MOUSE).matches,
    () => false,
  );
  const touched = useCallback(() => {
    setHint("over");
  }, []);
  // Once, and only if nobody has found out: one of them shows its corners and grows by one.
  useEffect(() => {
    const hand = hands[HINT];
    if (!mouse || reduce || !frames.length || hint !== "yet" || !hand) return;
    const wait = setTimeout(() => {
      if (window.scrollY > 40) return;
      setHint("on");
    }, 2600);
    return () => {
      clearTimeout(wait);
    };
  }, [frames, hands, hint, mouse, reduce]);
  useEffect(() => {
    const hand = hands[HINT];
    if (hint !== "on" || !hand) return;
    const play = animate(0, 1, {
      duration: 2.2,
      delay: 0.35,
      ease: "linear",
      onUpdate: (k) => {
        const size = 1 + 0.16 * (soft(k, 0, 0.4) - soft(k, 0.6, 1));
        hand.set({ ...hand.get(), size });
      },
      onComplete: () => {
        setHint("over");
      },
    });
    return () => {
      play.stop();
    };
  }, [hands, hint]);
  const { scrollYProgress } = useScroll({ target: root, offset: ["start start", "end end"] });
  // The wheel moves in steps; the spring makes one movement of them, without overshooting.
  const smooth = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 30,
    mass: 0.6,
    restDelta: 0.0001,
  });
  const cam = useTransform(() => {
    const raw = scrollYProgress.get() * END;
    const x = smooth.get() * END;
    if (reduce) return Math.round(raw);
    const stop = Math.floor(x);
    // It slows down at each stop, so there is time to read, and never stands still.
    return stop + mix(x - stop, soft(x - stop, 0, 1), 0.7);
  });
  const white = useTransform(() => {
    if (reduce) return cam.get() === END ? "none" : "scale(0)";
    const k = clamp((cam.get() - (END - 0.72)) / 0.7) ** 3;
    return k === 1 ? "none" : `scale(${k.toFixed(4)})`;
  });

  return (
    <section
      ref={root}
      aria-label="What it does"
      className="relative"
      style={{ height: `${String(END * LEG + 100)}svh` }}
    >
      {/* Where "How it works" leads: the first stop after the title. */}
      <span id="how" className="absolute" style={{ top: `${String(LEG)}svh` }} />
      <SceneContext value={{ cam, stage, reduce, mouse }}>
        <div ref={stage} className="sticky top-0 isolate h-svh overflow-hidden">
          <Things hands={hands} onReady={setFrames} />

          <div className="pointer-events-none absolute inset-0 z-[1] flex flex-col items-center justify-center gap-7 px-4 pt-10 text-center sm:gap-9 *:pointer-events-auto">
            <h1
              className={`${huge} max-w-[9.500em] text-[clamp(46px,14vw,64px)] sm:text-[clamp(64px,8.400vw,148px)]`}
            >
              <span className="sr-only">{pageWords.title}</span>
              <span aria-hidden="true" className="contents">
                <Words at={0}>{pageWords.title}</Words>
              </span>
            </h1>
            <Fly at={0} depth={0.62} className="flex flex-col items-center gap-7">
              <p
                className="hero-in max-w-[46ch] text-body-lg text-pretty text-muted"
                style={{ animationDelay: "620ms" }}
              >
                {pageWords.lead}
              </p>
              <div
                className="hero-in flex flex-wrap items-center justify-center gap-3"
                style={{ animationDelay: "700ms" }}
              >
                <Action href="#start">
                  {pageWords.action} <Arrow />
                </Action>
                <WatchFilm />
              </div>
              <ul
                className="hero-in flex items-center gap-4 text-small text-subtle"
                style={{ animationDelay: "780ms" }}
              >
                {agents.map((a) => (
                  <li key={a.name} className="flex items-center gap-1.5">
                    <Mark src={a.mark} className="size-4 !bg-subtle" />
                    {a.name}
                  </li>
                ))}
              </ul>
            </Fly>
          </div>

          {steps.map((s, i) => (
            <div
              key={s.text}
              className="pointer-events-none absolute inset-0 z-[1] flex flex-col items-center justify-center gap-6 px-4 text-center sm:gap-8"
            >
              <h2 className={`${huge} text-[clamp(52px,16vw,76px)] sm:text-[min(12vw,25svh)]`}>
                {s.say.map((line) => (
                  <span key={line} className="flex w-full justify-center gap-x-[0.22em]">
                    <Words at={i + 1}>{line}</Words>
                  </span>
                ))}
              </h2>
              <Fly
                at={i + 1}
                depth={0.56}
                className="max-w-[30ch] text-[18px] leading-[1.45] text-pretty text-text sm:text-[22px]"
              >
                {s.text}
              </Fly>
            </div>
          ))}

          {mouse && frames.length > 0 && (
            // Under the words, and after them for the keyboard.
            <div role="group" aria-label="Things you can move and resize" className="holds">
              <p id="hold-keys" className="sr-only">
                Arrows move it, plus and minus resize it, Escape puts it back.
              </p>
              {things.map((t, i) => {
                const frame = frames[i];
                const hand = hands[i];
                return frame && hand ? (
                  <Hold
                    key={t.make}
                    thing={t}
                    frame={frame}
                    hand={hand}
                    shown={i === HINT && hint === "on"}
                    onTouch={touched}
                  />
                ) : null;
              })}
            </div>
          )}

          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1] bg-accent"
            style={{ transform: white }}
          />
        </div>
      </SceneContext>
    </section>
  );
}
