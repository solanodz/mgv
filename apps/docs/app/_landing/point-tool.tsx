"use client";
import type { PlayerRef } from "@remotion/player";
import { useInView } from "motion/react";
import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as Keys,
  type PointerEvent as Pointer,
  type ReactNode,
} from "react";
import {
  asIs,
  brief,
  changed,
  FPS,
  H,
  isPiece,
  onto,
  pieces,
  planOf,
  sceneAt,
  scenes,
  understood,
  W,
  went,
  type Look,
  type Looks,
  type PieceId,
  type SceneId,
  type Timed,
} from "./point-plan";
import "./point-tool.css";
import { useReduced } from "./use-reduced";

const FilmPlayer = dynamic(() => import("./point-player").then((m) => m.FilmPlayer), {
  ssr: false,
});
const Still = dynamic(() => import("./point-player").then((m) => m.Still), { ssr: false });

const RAD = Math.PI / 180;
const spin = (x: number, y: number, a: number) => ({
  x: x * Math.cos(a * RAD) - y * Math.sin(a * RAD),
  y: x * Math.sin(a * RAD) + y * Math.cos(a * RAD),
});
const between = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const secs = (frames: number) => `${(frames / FPS).toFixed(1)} s`;

/** Where the film has a thing: its middle and its size in px of the film, and how it is turned. */
type Spot = {
  id: PieceId;
  cx: number;
  cy: number;
  w: number;
  h: number;
  turn: number;
  /** How much what it is in was scaled. */
  scale: number;
};
type Note = {
  key: number;
  frame: number;
  scene: SceneId;
  /** The thing it is about, what was done to it, and where it was. */
  pick: { id: PieceId; look: Look; spot: Spot } | null;
  point: { x: number; y: number } | null;
  /** About the whole scene. */
  span: boolean;
  remove: boolean;
  text: string;
};
/** The one being written: a new one, or one of the list. `mine` once its words are the person's. */
type Open = Note & { at: number | null; mine: boolean };
type Answer = { text: string; done: boolean; did: string; time: string[]; frame: number };
type Draft = {
  n: number;
  looks: Looks;
  speeds: Partial<Record<SceneId, number>>;
  out: SceneId[];
};
type State = {
  draft: Draft;
  notes: Note[];
  open: Open | null;
  answers: Answer[];
  phase: "notes" | "sending" | "working" | "fine";
  said: string;
};
const first: State = {
  draft: { n: 1, looks: {}, speeds: {}, out: [] },
  notes: [],
  open: null,
  answers: [],
  phase: "notes",
  said: "",
};

/** The film as it is on the table: the draft, with what the notes move in it already. */
function looksOf({ draft, notes, open }: State, but?: PieceId): Looks {
  const looks = { ...draft.looks };
  const put = (n: Note) => {
    if (n.pick) looks[n.pick.id] = onto(looks[n.pick.id], n.pick.look);
  };
  notes.forEach((n, k) => {
    if (open?.at !== k) put(n);
  });
  if (open && open.pick?.id !== but) put(open);
  return looks;
}
/** Where a thing is with what was done to it. */
function shapeOf(s: Spot, l: Look) {
  const d = spin(l.dx * s.scale, l.dy * s.scale, s.turn);
  return {
    cx: s.cx + d.x,
    cy: s.cy + d.y,
    w: s.w * l.size,
    h: s.h * l.size,
    turn: s.turn + l.turn,
  };
}
type Shape = ReturnType<typeof shapeOf>;
const lay = ({ cx, cy, w, h, turn }: Shape): CSSProperties => ({
  left: `${String(((cx - w / 2) / W) * 100)}%`,
  top: `${String(((cy - h / 2) / H) * 100)}%`,
  width: `${String((w / W) * 100)}%`,
  height: `${String((h / H) * 100)}%`,
  transform: turn ? `rotate(${String(turn)}deg)` : undefined,
});
/** The room it takes up. */
const roomOf = ({ cx, cy, w, h, turn }: Shape): Shape => {
  const c = Math.abs(Math.cos(turn * RAD));
  const s = Math.abs(Math.sin(turn * RAD));
  return { cx, cy, w: w * c + h * s, h: w * s + h * c, turn: 0 };
};

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    {children}
  </svg>
);
const Cross = () => (
  <Icon>
    <path d="M4 4l8 8M12 4l-8 8" />
  </Icon>
);
const Bin = () => (
  <Icon>
    <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 8.5h6l.5-8.5" />
  </Icon>
);
const Back = () => (
  <Icon>
    <path d="M5.5 3L2.5 6l3 3M2.5 6H9.5a3.5 3.5 0 0 1 0 7H6" />
  </Icon>
);
const Turn = () => (
  <Icon>
    <path d="M13 8a5 5 0 1 1-1.6-3.7M13 2v3.2H9.8" />
  </Icon>
);
const kinds: Record<string, ReactNode> = {
  words: <path d="M3 4.5V3h10v1.5M8 3v10M6 13h4" />,
  Picture: (
    <>
      <rect x="2" y="2.5" width="12" height="11" rx="2" />
      <path d="m2.5 11 3-3 2.5 2.5 2-2 3.5 3.5" />
    </>
  ),
  shape: <rect x="2.5" y="2.5" width="11" height="11" rx="2.5" />,
};

/** What is marked, named over it; under it when there is no room, or in it. */
function Tag({ id, says }: { id: PieceId; says: string }) {
  return (
    <div className="tag">
      <Icon>{kinds[pieces[id].kind]}</Icon>
      <b>{says}</b>
    </div>
  );
}
const GRIPS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

class Taken extends Error {}
const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** What an editable note says when only the hand spoke. */
const meant = (l: Look) =>
  !changed(l) ? "" : l.size !== 1 || l.turn !== 0 ? "Make it like this." : "Move it here.";
const nameOf = (n: Note) =>
  n.span ? n.scene : n.pick ? pieces[n.pick.id].name : n.point ? "This spot" : "This moment";

/** What the page does with a note, and the answer it gives, in the shape the tool's have. */
function answered(note: Note, draft: Draft): { draft: Draft; answer: Omit<Answer, "frame"> } {
  const next: Draft = { ...draft, looks: { ...draft.looks }, speeds: { ...draft.speeds } };
  const { pick, scene, text } = note;
  const time: string[] = [];
  const did: string[] = [];
  if (note.remove) {
    next.out = [...draft.out, scene];
    return { draft: next, answer: { text, done: true, did: "It is out of the film.", time } };
  }
  const moved = pick !== null && changed(pick.look);
  if (moved) {
    next.looks[pick.id] = onto(next.looks[pick.id], pick.look);
    const placed = pick.look.size === 1 && pick.look.turn === 0;
    if (!understood(text, "piece"))
      did.push(placed ? "It is where you put it." : "It is as you left it.");
    time.push(`Now ${placed ? "where you put it" : "as you left it"}, ${went(pick.look)}`);
  }
  const asked = understood(text, pick ? "piece" : "scene");
  if (asked) {
    if (pick) {
      const was = next.looks[pick.id];
      const { size = 1, dx = 0, dy = 0, ...rest } = asked.look;
      const look = onto(was, { ...asIs, ...rest, size, dx, dy });
      // Grown past the edge, it comes back into the frame.
      if (size > 1 && pieces[pick.id].kind !== "Picture") {
        const r = roomOf(shapeOf(pick.spot, look));
        const edge = 48;
        const over = (c: number, s: number, end: number) =>
          s > end - edge * 2 ? end / 2 - c : between(c, edge + s / 2, end - edge - s / 2) - c;
        look.dx += Math.round(over(r.cx, r.w, W));
        look.dy += Math.round(over(r.cy, r.h, H));
      }
      next.looks[pick.id] = look;
    }
    if (asked.speed) {
      const before = planOf(draft.speeds, []).find((s) => s.id === scene);
      next.speeds[scene] = (draft.speeds[scene] ?? 1) * asked.speed;
      const now = planOf(next.speeds, []).find((s) => s.id === scene);
      if (before && now)
        time.push(
          `${scene}: ${secs(before.to - before.from)} before, ${secs(now.to - now.from)} now`,
        );
    }
    if (asked.out && draft.out.length < scenes.length - 1) next.out = [...draft.out, scene];
    did.push(...asked.did);
  } else if (moved && text !== meant(pick.look))
    did.push("What you wrote needs your agent, and none reads this page.");
  if (did.length) return { draft: next, answer: { text, done: true, did: did.join(" "), time } };
  return {
    draft,
    answer: {
      text,
      done: false,
      did: "No agent reads this page. Here you can ask for bigger, smaller, a color, faster or remove. Yours reads whatever you write.",
      time,
    },
  };
}

/**
 * The draft's page, to try: the tool's own layout, words and behavior (packages/render), over a
 * film that is really playing. It shows how it is used once, by itself, and stops at the first touch.
 */
export function PointTool() {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const aim = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLFormElement>(null);
  const words = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const clock = useRef<HTMLOutputElement>(null);
  const needle = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const reduce = useReduced();
  const near = useInView(root, { once: true, margin: "800px 0px" });
  const inView = useInView(root, { amount: 0.4 });

  const [player, setPlayer] = useState<PlayerRef | null>(null);
  const [state, setState] = useState(first);
  const now = useRef(first);
  /** Changes what is on the table, for the ones that come right after too. */
  const set = useCallback((f: (s: State) => State) => {
    now.current = f(now.current);
    setState(now.current);
  }, []);
  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(0);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [over, setOver] = useState<PieceId | null>(null);
  const [holding, setHolding] = useState(false);
  const [settling, setSettling] = useState(false);
  const [press, setPress] = useState("");
  const [wide, setWide] = useState(1024);
  /** The demonstration is playing. */
  const [demo, setDemo] = useState(false);
  const started = useRef(false);
  const alive = useRef(false);
  const visible = useRef(false);
  const held = useRef(false);
  const flyFrom = useRef<DOMRect | null>(null);
  const keys = useRef(1);

  const { draft, notes, open, answers, phase, said } = state;
  const busy = phase === "sending" || phase === "working";
  const plan = useMemo(() => planOf(draft.speeds, draft.out), [draft]);
  const last = (plan[plan.length - 1]?.to ?? 1) - 1;
  const looks = useMemo(() => looksOf(state), [state]);
  const film = useMemo(() => ({ plan, looks, settling }), [plan, looks, settling]);
  const still = useMemo(() => ({ plan, looks: draft.looks, settling: false }), [plan, draft]);
  const removed = notes.flatMap((n) => (n.remove ? [n.scene] : []));

  const seek = useCallback(
    (f: number) => {
      player?.pause();
      player?.seekTo(between(Math.round(f), 0, last));
    },
    [player, last],
  );
  /** The frame in front of them. */
  const shownAt = () => player?.getCurrentFrame() ?? 0;

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const size = new ResizeObserver(() => {
      setWide(el.clientWidth);
    });
    size.observe(el);
    return () => {
      size.disconnect();
    };
  }, []);

  // ── The player. The clock moves by itself: at 60 frames a second the page isn't drawn again.
  useEffect(() => {
    if (!player) return;
    const show = () => {
      const f = player.getCurrentFrame();
      if (range.current) {
        range.current.value = String(f);
        range.current.setAttribute("aria-valuetext", secs(f));
      }
      if (clock.current) clock.current.textContent = `${secs(f)} / ${secs(last + 1)}`;
      if (needle.current) needle.current.style.left = `${String(((f + 0.5) / (last + 1)) * 100)}%`;
      if (!player.isPlaying()) {
        setFrame(f);
        return;
      }
      const s = now.current;
      const at = sceneAt(plan, f);
      if (!at) return;
      // Being written about, a scene plays over and over.
      if (s.open?.span) {
        const on = plan.find((p) => p.id === s.open?.scene);
        if (on && (f < on.from || f >= on.to - 1)) player.seekTo(on.from);
      } else if (s.notes.some((n) => n.remove && n.scene === at.id)) {
        const out = (id: SceneId) => s.notes.some((n) => n.remove && n.scene === id);
        const next =
          plan.find((p) => p.from >= at.to && !out(p.id)) ?? plan.find((p) => !out(p.id));
        if (next) player.seekTo(next.from);
      }
    };
    const on = () => {
      setPlaying(true);
      setOver(null);
    };
    const off = () => {
      setPlaying(false);
      show();
    };
    player.addEventListener("frameupdate", show);
    player.addEventListener("play", on);
    player.addEventListener("pause", off);
    show();
    return () => {
      player.removeEventListener("frameupdate", show);
      player.removeEventListener("play", on);
      player.removeEventListener("pause", off);
    };
  }, [player, plan, last]);

  /** What is on the frame now, measured in the film itself. */
  const measure = useCallback((): Spot[] => {
    const el = stage.current;
    const at = sceneAt(plan, player?.getCurrentFrame() ?? 0);
    const scene = at && el?.querySelector(`.film [data-scene="${at.id}"]`);
    if (!el || !scene) return [];
    const r = el.getBoundingClientRect();
    const k = W / r.width;
    const all = looksOf(now.current);
    return [...scene.querySelectorAll<HTMLElement>("[data-piece]")].flatMap((e) => {
      const id = e.dataset.piece ?? "";
      if (!isPiece(id) || all[id]?.gone) return [];
      const b = e.getBoundingClientRect();
      let turn = 0;
      let size = 1;
      let scale = 1;
      for (let p: HTMLElement | null = e; p; p = p.parentElement?.closest("[data-piece]") ?? null) {
        const m = new DOMMatrix(getComputedStyle(p).transform);
        turn += Math.atan2(m.b, m.a) / RAD;
        size *= Math.hypot(m.a, m.b);
        const of = p.dataset.piece ?? "";
        const l = p !== e && isPiece(of) ? all[of] : undefined;
        if (l) {
          turn += l.turn;
          size *= l.size;
          scale *= l.size;
        }
      }
      const spot: Spot = {
        id,
        cx: (b.left + b.width / 2 - r.left) * k,
        cy: (b.top + b.height / 2 - r.top) * k,
        w: e.offsetWidth * size,
        h: e.offsetHeight * size,
        turn: Math.round(turn * 10) / 10,
        scale,
      };
      const seen = spot.w > 12 && spot.cx > 0 && spot.cx < W && spot.cy > 0 && spot.cy < H;
      return seen ? [spot] : [];
    });
  }, [plan, player]);
  useLayoutEffect(() => {
    // The boxes are only known once the frame is drawn.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!playing) setSpots(measure());
  }, [measure, playing, frame, looks]);

  /** What is under a place of the frame, from the top down. Thin things take a finger's room. */
  const under = (x: number, y: number) => {
    const all = looksOf(now.current);
    const room = (8 * W) / (stage.current?.clientWidth ?? W);
    return measure()
      .reverse()
      .filter((s) => {
        const o = shapeOf(s, all[s.id] ?? asIs);
        const p = spin(x - o.cx, y - o.cy, -o.turn);
        return Math.abs(p.x) <= o.w / 2 + room && Math.abs(p.y) <= o.h / 2 + room;
      });
  };
  const placeOf = (e: { clientX: number; clientY: number }) => {
    const r = stage.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  // ── Notes.
  const focus = () => {
    // By touch the keyboard would cover the film before they saw what they picked.
    if (matchMedia("(hover: hover)").matches && !alive.current)
      requestAnimationFrame(() => {
        words.current?.focus({ preventScroll: true });
        words.current?.select();
      });
  };
  const begin = (n: Partial<Open>) => {
    player?.pause();
    const at = shownAt();
    set((s) => ({
      ...s,
      said: "",
      phase: "notes",
      open: {
        key: keys.current++,
        frame: at,
        scene: sceneAt(plan, at)?.id ?? "sold",
        pick: null,
        point: null,
        span: false,
        remove: false,
        text: "",
        at: null,
        mine: false,
        ...n,
      },
    }));
    setOver(null);
  };
  /** Puts what is being written in the list; what has nothing to say isn't kept. */
  const keep = (s: State, saving: boolean): State => {
    const o = s.open;
    if (!o) return s;
    const { at, mine, ...n } = o;
    const moved = n.pick !== null && changed(n.pick.look);
    const text =
      (mine || saving || at !== null ? n.text.trim() : "") || (n.pick ? meant(n.pick.look) : "");
    if (!text && !moved) return { ...s, open: null };
    const note = { ...n, text };
    flyFrom.current = pop.current?.getBoundingClientRect() ?? null;
    return {
      ...s,
      open: null,
      notes: at === null ? [...s.notes, note] : s.notes.map((x, k) => (k === at ? note : x)),
    };
  };
  /** Going on to something else keeps what was written. */
  const leave = () => {
    set((s) => keep(s, false));
  };
  const save = () => {
    const o = now.current.open;
    if (o && !o.text.trim() && !(o.pick && changed(o.pick.look))) {
      pop.current?.classList.remove("empty");
      pop.current?.getBoundingClientRect();
      pop.current?.classList.add("empty");
      words.current?.focus({ preventScroll: true });
      return;
    }
    set((s) => keep(s, true));
  };
  const close = () => {
    set((s) => ({ ...s, open: null }));
  };
  const drop = (k: number) => {
    set((s) => ({ ...s, open: null, notes: s.notes.filter((_, j) => j !== k), said: "" }));
  };
  const edit = (k: number) => {
    leave();
    const n = now.current.notes[k];
    if (!n) return;
    seek(n.frame);
    if (n.remove) return;
    set((s) => ({ ...s, said: "", open: { ...n, at: k, mine: true } }));
    focus();
  };
  const pickPiece = (spot: Spot, point: Note["point"]) => {
    begin({ pick: { id: spot.id, look: asIs, spot }, point, text: pieces[spot.id].ask });
  };
  const pickScene = (s: Timed) => {
    leave();
    if (removed.includes(s.id)) {
      seek(s.from);
      return;
    }
    const f = Math.round(s.from + (s.to - s.from) * 0.6);
    seek(f);
    begin({ span: true, scene: s.id, frame: f, text: "Make this faster" });
    focus();
  };
  const cut = (s: Timed) => {
    leave();
    const k = now.current.notes.findIndex((n) => n.remove && n.scene === s.id);
    if (k >= 0) {
      drop(k);
      return;
    }
    if (now.current.notes.filter((n) => n.remove).length >= plan.length - 1) return;
    const note: Note = {
      key: keys.current++,
      frame: s.from,
      scene: s.id,
      pick: null,
      point: null,
      span: true,
      remove: true,
      text: "Remove this scene",
    };
    player?.pause();
    set((v) => {
      const all = [...v.notes, note];
      const gone = all.flatMap((n) => (n.remove ? [n.scene] : []));
      const left = plan.reduce((sum, p) => sum + (gone.includes(p.id) ? 0 : p.to - p.from), 0);
      return {
        ...v,
        phase: "notes",
        notes: all,
        said: `Without what you removed, the film is ${secs(left)}. Play skips it.`,
      };
    });
  };
  const change = (look: Look) => {
    set((s) =>
      s.open?.pick
        ? {
            ...s,
            open: {
              ...s.open,
              // A note to start from isn't what they mean once their hand said something else.
              text: s.open.mine ? s.open.text : "",
              mine: true,
              pick: { ...s.open.pick, look },
            },
          }
        : s,
    );
  };

  /** The agent's part, played by the page: it works, and the next draft has what they asked for. */
  const send = async () => {
    leave();
    const { notes: asked } = now.current;
    const here = sceneAt(plan, shownAt())?.id;
    const kept = asked.filter((n) => !n.remove);
    const lead = kept.find((n) => n.scene === here) ?? kept[0] ?? asked[0];
    if (!lead) return;
    set((s) => ({ ...s, phase: "sending", said: "Sending…" }));
    await nap(450);
    set((s) => ({
      ...s,
      phase: "working",
      said: "Sent. Your agent changes the film and opens a new draft.",
    }));
    await nap(1900);
    let next = { ...now.current.draft, n: now.current.draft.n + 1 };
    const done = asked.map((n) => {
      const a = answered(n, next);
      next = a.draft;
      return { n, answer: a.answer };
    });
    const was = planOf(now.current.draft.speeds, now.current.draft.out);
    const is = planOf(next.speeds, next.out);
    /** The same moment of a scene in the new draft. */
    const seen = (n: Note) => {
      const a = was.find((s) => s.id === n.scene);
      const b = is.find((s) => s.id === n.scene);
      return a && b ? Math.round(b.from + ((n.frame - a.from) * a.speed) / b.speed) : 0;
    };
    const to = seen(lead);
    setSettling(true);
    set((s) => ({
      ...s,
      phase: "notes",
      draft: next,
      notes: [],
      open: null,
      said: "",
      answers: done.map(({ n, answer }) => ({ ...answer, frame: seen(n) })),
    }));
    player?.pause();
    player?.seekTo(to);
    await nap(1300);
    setSettling(false);
  };

  // ── Dragging: the thing itself follows the hand, in the film.
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    grip: "move" | "turn" | readonly [number, number];
    look: Look;
    spot: Spot | null;
    on: boolean;
  } | null>(null);
  const dropped = useRef(false);
  const down = (e: Pointer<HTMLDivElement>) => {
    dropped.current = false;
    if (e.button !== 0 || !e.isPrimary || busy || playing) return;
    const p = placeOf(e);
    const o = now.current.open;
    const held = o?.pick && under(p.x, p.y).some((s) => s.id === o.pick?.id) ? o.pick : null;
    // A finger scrolls the page, until it has picked something.
    if (e.pointerType === "touch" && !held) return;
    const top = held ? null : (under(p.x, p.y)[0] ?? null);
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      grip: "move",
      look: held?.look ?? asIs,
      spot: held?.spot ?? top,
      on: false,
    };
    if (held) e.currentTarget.setPointerCapture(e.pointerId);
  };
  const grab = (grip: "turn" | readonly [number, number], e: Pointer<HTMLElement>) => {
    const pick = now.current.open?.pick;
    if (e.button !== 0 || !pick || busy) return;
    e.preventDefault();
    e.stopPropagation();
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      grip,
      look: pick.look,
      spot: pick.spot,
      on: true,
    };
    aim.current?.setPointerCapture(e.pointerId);
    setHolding(true);
  };
  /** What pulling a corner, or turning, leaves: the corner across from it stays. */
  const pulled = (
    spot: Spot,
    look: Look,
    grip: "turn" | readonly [number, number],
    from: { x: number; y: number },
    to: { x: number; y: number },
  ): Look => {
    const base = onto(looksOf(now.current, spot.id)[spot.id], look);
    const o = shapeOf(spot, base);
    if (grip === "turn") {
      const a = (p: { x: number; y: number }) => Math.atan2(p.y - o.cy, p.x - o.cx) / RAD;
      let turn = look.turn + a(to) - a(from);
      const straight = Math.round(turn / 15) * 15;
      turn = Math.abs(turn - straight) < 3 ? straight : Math.round(turn);
      return { ...look, turn: turn - 360 * Math.round(turn / 360) };
    }
    const [gx, gy] = grip;
    const d = { x: gx * o.w, y: gy * o.h };
    const v = spin(to.x - from.x, to.y - from.y, -o.turn);
    const by = between(
      1 + (v.x * d.x + v.y * d.y) / (d.x ** 2 + d.y ** 2),
      0.2 / look.size,
      4 / look.size,
    );
    const size = Math.round(look.size * by * 100) / 100;
    const grown = size / look.size - 1;
    const c = spin((d.x / 2) * grown, (d.y / 2) * grown, o.turn);
    const l = spin(c.x / spot.scale, c.y / spot.scale, -spot.turn);
    return { ...look, size, dx: Math.round(look.dx + l.x), dy: Math.round(look.dy + l.y) };
  };
  const move = (e: Pointer<HTMLDivElement>) => {
    const d = drag.current;
    const p = placeOf(e);
    if (!d) {
      if (e.pointerType === "touch" || playing || busy) return;
      const top = under(p.x, p.y)[0];
      setOver(top && top.id !== open?.pick?.id ? top.id : null);
      return;
    }
    if (e.pointerId !== d.id || !d.spot) return;
    if (!d.on) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
      if (now.current.open?.pick?.id !== d.spot.id) {
        leave();
        const fresh = measure().find((s) => s.id === d.spot?.id) ?? d.spot;
        d.spot = fresh;
        begin({ pick: { id: fresh.id, look: asIs, spot: fresh } });
      }
      d.on = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setHolding(true);
    }
    const from = placeOf({ clientX: d.x, clientY: d.y });
    if (d.grip !== "move") {
      change(pulled(d.spot, d.look, d.grip, from, p));
      return;
    }
    const base = shapeOf(d.spot, onto(looksOf(now.current, d.spot.id)[d.spot.id], d.look));
    // Its middle stays on the frame.
    const x = between(p.x - from.x, -base.cx, W - base.cx);
    const y = between(p.y - from.y, -base.cy, H - base.cy);
    const l = spin(x / d.spot.scale, y / d.spot.scale, -d.spot.turn);
    change({ ...d.look, dx: Math.round(d.look.dx + l.x), dy: Math.round(d.look.dy + l.y) });
  };
  const release = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.on) return;
    dropped.current = true;
    setHolding(false);
    focus();
  };
  const click = (e: { clientX: number; clientY: number }) => {
    if (dropped.current) {
      dropped.current = false;
      return;
    }
    if (busy || !player) return;
    if (playing) {
      player.pause();
      return;
    }
    const p = placeOf(e);
    const here = under(p.x, p.y);
    const was = now.current.open;
    const k = here.findIndex((s) => s.id === was?.pick?.id);
    // On what they already changed: it stays theirs.
    if (was?.pick && k >= 0 && changed(was.pick.look)) return;
    // Again in the same place: what is behind.
    const again = k >= 0 && was?.point && Math.hypot(p.x - was.point.x, p.y - was.point.y) < 24;
    const next = again ? here[(k + 1) % here.length] : here[0];
    if (k >= 0 && !again) return;
    leave();
    if (next) pickPiece(next, p);
    else if (was) return;
    else begin({ point: p });
    focus();
  };
  const nudge = (e: Keys) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      e.key
    ];
    if (!by || !open?.pick || busy) return;
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    const { look } = open.pick;
    change({ ...look, dx: look.dx + (by[0] ?? 0) * step, dy: look.dy + (by[1] ?? 0) * step });
  };

  // ── A saved card goes from where it was written to its place in the stack.
  useLayoutEffect(() => {
    const from = flyFrom.current;
    const box = root.current;
    const li = list.current?.lastElementChild;
    flyFrom.current = null;
    if (!from?.width || !box || !(li instanceof HTMLElement)) return;
    li.scrollIntoView({ block: "nearest" });
    const to = li.getBoundingClientRect();
    if (reduce || matchMedia("(max-width: 819px)").matches) return;
    const r = box.getBoundingClientRect();
    const copy = li.cloneNode(true);
    if (!(copy instanceof HTMLElement)) return;
    copy.classList.add("flyer");
    copy.inert = true;
    Object.assign(copy.style, {
      left: `${String(to.left - r.left)}px`,
      top: `${String(to.top - r.top)}px`,
      width: `${String(to.width)}px`,
      height: `${String(to.height)}px`,
    });
    li.style.visibility = "hidden";
    box.append(copy);
    const landed = () => {
      copy.remove();
      li.style.visibility = "";
    };
    copy
      .animate(
        [
          {
            transform: `translate(${String(from.left - to.left)}px, ${String(from.top - to.top)}px)`,
          },
          { transform: "none" },
        ],
        { duration: 320, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      )
      .finished.then(landed, landed);
  }, [notes, reduce]);

  // ── Where the note goes: next to what is picked, never over it.
  const pickId = open?.pick?.id;
  const openKey = open?.key;
  const shape =
    open?.pick &&
    shapeOf(open.pick.spot, onto(looksOf(state, open.pick.id)[open.pick.id], open.pick.look));
  useLayoutEffect(() => {
    const card = pop.current;
    const box = root.current;
    const el = stage.current;
    if (!card || !box || !el || holding) return;
    const r = box.getBoundingClientRect();
    const s = el.getBoundingClientRect();
    box.style.setProperty("--under", `${String(Math.round(s.bottom - r.top + 12))}px`);
    const rel = (e: Element) => {
      const q = e.getBoundingClientRect();
      return { l: q.left - r.left, t: q.top - r.top, r: q.right - r.left, b: q.bottom - r.top };
    };
    const side = box.querySelector(".notes");
    const foot = box.querySelector(".foot");
    if (!side || !foot) return;
    const G = 12;
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    const wall = rel(side).l;
    const inPanel = r.width - G - w;
    const place = (x: number, y: number, from: string) => {
      card.style.left = `${String(Math.round(x))}px`;
      card.style.top = `${String(Math.round(y))}px`;
      card.style.transformOrigin = from;
    };
    const marks = [
      ...el.querySelectorAll(".ring.on, .was, .corners > *, .flag .tag, .pin.live"),
    ].map(rel);
    // About time and not a place, it goes over the agent's card: nothing of the film is covered.
    if (!marks.length) {
      place(inPanel, rel(foot).t - h - G, "0 100%");
      return;
    }
    const o = {
      l: Math.min(...marks.map((m) => m.l)),
      t: Math.min(...marks.map((m) => m.t)),
      r: Math.max(...marks.map((m) => m.r)),
      b: Math.max(...marks.map((m) => m.b)),
    };
    const k = s.width / W;
    const all = looksOf(now.current);
    // Best where it hides nothing else that could be picked.
    const others = spots
      .filter((q) => q.id !== pickId && q.w * q.h < W * H * 0.4)
      .map((q) => {
        const b = roomOf(shapeOf(q, all[q.id] ?? asIs));
        const x = s.left - r.left + (b.cx - b.w / 2) * k;
        const y = s.top - r.top + (b.cy - b.h / 2) * k;
        return { l: x, t: y, r: x + b.w * k, b: y + b.h * k };
      });
    const hides = (x: number, y: number) =>
      others.reduce(
        (sum, q) =>
          sum +
          Math.max(0, Math.min(x + w, q.r) - Math.max(x, q.l)) *
            Math.max(0, Math.min(y + h, q.b) - Math.max(y, q.t)),
        0,
      );
    const y = between(o.t, G, r.height - G - h);
    const xs = [(o.l + o.r) / 2 - w / 2, o.l, o.r - w].map((v) => between(v, G, wall - w - G));
    const [best] = [
      { x: o.r + G, y, from: "0 24px" },
      { x: o.l - G - w, y, from: "100% 24px" },
      ...xs.map((x) => ({ x, y: o.b + G, from: "50% 0" })),
      ...xs.map((x) => ({ x, y: o.t - G - h, from: "50% 100%" })),
    ]
      .filter((v) => v.x >= G && v.x + w <= wall - G && v.y >= G && v.y + h <= r.height - G)
      .map((v) => ({ ...v, cost: hides(v.x, v.y) }))
      .sort((a, b) => a.cost - b.cost);
    // No room by it: at the top of the stack.
    if (best) place(best.x, best.y, best.from);
    else place(inPanel, rel(side).t, "0 0");
    // Writing doesn't make it jump: it is placed again only when what it is about changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey, pickId, holding, frame]);

  // ── How it is used, once, by itself.
  const act = useRef({ begin, change, save, send, pickPiece, measure, pulled, seek });
  useEffect(() => {
    act.current = { begin, change, save, send, pickPiece, measure, pulled, seek };
  });
  useEffect(() => {
    visible.current = inView;
    if (!player) return;
    // Out of sight it stops, and goes on from there.
    if (!inView && player.isPlaying()) {
      player.pause();
      held.current = true;
    } else if (inView && held.current) {
      held.current = false;
      player.play();
    }
  }, [inView, player]);
  const run = useCallback(async () => {
    const box = root.current;
    const el = stage.current;
    const cursor = hand.current;
    if (!player || !box || !el || !cursor) return;
    const wait = async (ms: number) => {
      const until = performance.now() + ms;
      do {
        await nap(Math.min(60, Math.max(0, until - performance.now())));
        if (!alive.current) throw new Taken();
      } while (performance.now() < until || !visible.current);
    };
    let at = { x: el.clientWidth * 0.82, y: el.clientHeight * 0.96 };
    /** To a place of an element, along a slight curve. */
    const to = async (e: Element | null, fx: number, fy: number, ms = 750) => {
      if (!e) return;
      const q = e.getBoundingClientRect();
      const r = box.getBoundingClientRect();
      const end = { x: q.left - r.left + q.width * fx, y: q.top - r.top + q.height * fy };
      const pos = (p: { x: number; y: number }) => `translate(${String(p.x)}px, ${String(p.y)}px)`;
      cursor.animate([{ transform: pos(at) }, { transform: pos(end) }], {
        duration: ms,
        easing: "cubic-bezier(0.65, 0, 0.2, 1)",
        fill: "forwards",
      });
      at = end;
      await wait(ms);
    };
    const inFilm = async (x: number, y: number, ms?: number) => {
      await to(el, x / W, y / H, ms);
    };
    const tap = async (what = "") => {
      cursor.classList.add("down");
      setPress(what);
      await wait(150);
      cursor.classList.remove("down");
      setPress("");
    };
    const type = async (text: string) => {
      for (let i = 1; i <= text.length; i++) {
        set((s) =>
          s.open ? { ...s, open: { ...s.open, text: text.slice(0, i), mine: true } } : s,
        );
        await wait(34);
      }
    };
    /** Stops on the scene and picks a thing of it. */
    const pick = async (id: PieceId, fx: number, fy: number) => {
      const spot = act.current.measure().find((s) => s.id === id);
      if (!spot) return null;
      const p = { x: spot.cx + (fx - 0.5) * spot.w, y: spot.cy + (fy - 0.5) * spot.h };
      const going = inFilm(p.x, p.y);
      going.catch(() => undefined);
      await wait(420);
      setOver(id);
      await going;
      await wait(200);
      await tap();
      act.current.pickPiece(spot, p);
      set((s) => (s.open ? { ...s, open: { ...s.open, text: "", mine: true } } : s));
      await wait(500);
      return spot;
    };
    const unpaid = planOf({}, []).find((s) => s.id === "unpaid");
    if (!unpaid) return;
    player.seekTo(0);
    player.play();
    await wait(1600);
    cursor.style.opacity = "1";
    await inFilm(700, 700, 1100);
    while (player.getCurrentFrame() < unpaid.from + 2.6 * FPS) await wait(30);
    await tap();
    player.pause();
    act.current.seek(unpaid.from + Math.round(2.6 * FPS));
    await wait(700);

    // Pulls the headline's corner.
    const line = await pick("nobody", 0.5, 0.55);
    if (line) {
      const corner = { x: line.cx + line.w / 2, y: line.cy + line.h / 2 };
      await inFilm(corner.x + 8, corner.y + 8, 550);
      cursor.classList.add("down");
      setHolding(true);
      const end = { x: corner.x + line.w * 0.16, y: corner.y + line.h * 0.16 };
      const going = inFilm(end.x + 8, end.y + 8, 900);
      going.catch(() => undefined);
      const start = performance.now();
      for (let k = 0; k < 1;) {
        await wait(16);
        k = Math.min(1, (performance.now() - start) / 900);
        // The same curve as the hand's.
        const e = k * k * (3 - 2 * k);
        const p = { x: corner.x + (end.x - corner.x) * e, y: corner.y + (end.y - corner.y) * e };
        act.current.change(act.current.pulled(line, asIs, [1, 1], corner, p));
      }
      await going;
      cursor.classList.remove("down");
      setHolding(false);
      await wait(500);
      await type("Make it white");
      await wait(350);
      await to(box.querySelector(".keep"), 0.5, 0.55);
      await tap("keep");
      act.current.save();
      await wait(700);
    }
    // Asks for another thing in words.
    if (await pick("invoice", 0.72, 0.6)) {
      await type("Make it black");
      await wait(350);
      await to(box.querySelector(".keep"), 0.5, 0.55);
      await tap("keep");
      act.current.save();
      await wait(600);
    }
    await to(box.querySelector(".send"), 0.5, 0.55);
    await wait(150);
    await tap("send");
    const sent = act.current.send();
    await wait(500);
    cursor.style.opacity = "0";
    await sent;
    await wait(900);
    // The new draft, from the scene they changed.
    player.seekTo(unpaid.from);
    player.play();
  }, [player, set]);
  const show = useCallback(() => {
    alive.current = true;
    setDemo(true);
    const end = () => {
      alive.current = false;
      if (hand.current) hand.current.style.opacity = "0";
      setPress("");
      setHolding(false);
      setDemo(false);
    };
    void run().then(end, (e: unknown) => {
      end();
      if (!(e instanceof Taken)) throw e;
    });
  }, [run]);
  useEffect(() => {
    if (!player || !inView || started.current) return;
    started.current = true;
    // Asked for less motion, nothing moves by itself: it waits on a full frame.
    if (reduce) player.seekTo(Math.round(5.6 * FPS));
    else queueMicrotask(show);
  }, [player, inView, reduce, show]);
  const take = () => {
    alive.current = false;
  };
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  const again = () => {
    set(() => first);
    setSettling(false);
    if (reduce) seek(5.6 * FPS);
    else show();
  };

  const hovered = over && !holding ? spots.find((s) => s.id === over) : undefined;
  const px = wide / W;
  /** Where a tag goes: over the thing, or under when there is no room, or in it. */
  const seat = (s: Shape) => {
    const r = roomOf(s);
    const above = (r.cy - r.h / 2) * px > 44;
    const room = (H - r.cy - r.h / 2) * px > 44;
    return `${above ? "" : room ? "below" : "within"} ${r.cx - r.w / 2 > W * 0.6 ? "end" : ""}`;
  };
  const was =
    open?.pick && changed(open.pick.look)
      ? shapeOf(open.pick.spot, looksOf(state, open.pick.id)[open.pick.id] ?? asIs)
      : null;
  const flag = shape ? seat(shape) : "";
  const count = notes.length;
  const hint = playing
    ? "Click the film to stop on a moment."
    : open?.span
      ? "Play repeats it."
      : open?.pick
        ? "Drag to move, corners resize, the round handle turns."
        : open
          ? "Click something in the film to pick it."
          : "Click what you would change, or drag it. Scenes are below.";
  const doing =
    phase === "fine"
      ? "has your answer"
      : busy
        ? "has your notes"
        : !count && answers.length
          ? "made this draft"
          : "is waiting for your notes";
  const size = open?.pick?.look.size ?? 1;
  const field = (to: (l: Look, v: number) => Look, min: number, max: number) =>
    function typed(e: { target: HTMLInputElement }) {
      const v = e.target.valueAsNumber;
      if (open?.pick && v >= min && v <= max) change(to(open.pick.look, v));
    };

  return (
    <div className="flex flex-col gap-4">
      <div
        ref={root}
        role="group"
        aria-label="Try it: a draft to change"
        className={`draft ${open ? "writing" : ""} ${busy || phase === "fine" ? "sent" : ""}`}
        onPointerDownCapture={take}
        onKeyDownCapture={take}
        onFocusCapture={take}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.stopPropagation();
            close();
          }
        }}
      >
        <header className="bar">
          <b>acme</b>
          <span>
            Draft{draft.n > 1 ? ` ${String(draft.n)}` : ""}, {secs(last + 1)}
          </span>
        </header>

        <div ref={stage} className="stage">
          <div className="film" aria-hidden="true">
            {near ? <FilmPlayer film={film} onReady={setPlayer} /> : null}
          </div>
          <div
            ref={aim}
            className={`aim ${playing ? "playing" : ""} ${over ? "can" : ""} ${holding ? "held" : ""} ${open?.pick ? "picked" : ""}`}
            role={open?.pick ? "group" : undefined}
            tabIndex={open?.pick ? 0 : undefined}
            aria-label={
              open?.pick ? `${pieces[open.pick.id].name}. The arrow keys move it.` : undefined
            }
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={release}
            onPointerCancel={release}
            onPointerLeave={() => {
              if (!alive.current) setOver(null);
            }}
            onClick={click}
            onKeyDown={nudge}
          />
          {!playing && !busy && !open
            ? spots.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="reach"
                  style={lay(roomOf(shapeOf(s, looks[s.id] ?? asIs)))}
                  aria-label={`Write about ${pieces[s.id].name}`}
                  onClick={() => {
                    pickPiece(s, null);
                    focus();
                  }}
                />
              ))
            : null}
          {hovered ? (
            <div
              className={`ring over ${seat(shapeOf(hovered, looks[hovered.id] ?? asIs))}`}
              style={lay(shapeOf(hovered, looks[hovered.id] ?? asIs))}
            >
              <Tag id={hovered.id} says={pieces[hovered.id].name} />
            </div>
          ) : null}
          {was ? <div className="was" style={lay(was)} /> : null}
          {open?.pick && shape ? (
            <>
              <div
                className={`ring on ${changed(open.pick.look) ? "went" : ""}`}
                style={lay(shape)}
              />
              <div className={`flag ${flag}`} style={lay(roomOf(shape))}>
                <Tag id={open.pick.id} says={brief(open.pick.look) || pieces[open.pick.id].name} />
              </div>
              <div className="corners" style={lay(shape)}>
                {GRIPS.map((g) => (
                  <i
                    key={g.join()}
                    onPointerDown={(e) => {
                      grab(g, e);
                    }}
                  />
                ))}
                <span
                  className="knob"
                  style={
                    (shape.cy + shape.h / 2) * px + 44 < H * px && !flag.includes("below")
                      ? { top: "calc(100% + 30px)" }
                      : (shape.cy - shape.h / 2) * px > 80
                        ? { top: "-60px" }
                        : { top: "calc(100% - 30px)" }
                  }
                  onPointerDown={(e) => {
                    grab("turn", e);
                  }}
                >
                  <Turn />
                </span>
              </div>
            </>
          ) : null}
          {open?.point && !open.pick ? (
            <span className="pin live" style={pinAt(open.point.x, open.point.y)}>
              {(open.at ?? count) + 1}
            </span>
          ) : null}
          {!open && !playing
            ? notes.map((n, k) => {
                if (n.span || Math.abs(n.frame - frame) > FPS / 2) return null;
                const s = n.pick && roomOf(shapeOf(n.pick.spot, looks[n.pick.id] ?? asIs));
                const p = s ? { x: s.cx - s.w / 2, y: s.cy - s.h / 2 } : n.point;
                return p ? (
                  <span key={n.key} className="pin" style={pinAt(p.x, p.y)}>
                    {k + 1}
                  </span>
                ) : null;
              })
            : null}
        </div>

        <section className="player card" aria-label="Player and scenes">
          <div className="controls">
            <button
              type="button"
              className="key bare only"
              aria-label={playing ? "Pause" : "Play"}
              onClick={() => {
                if (!open?.span) leave();
                if (playing) player?.pause();
                else player?.play();
              }}
            >
              <Icon>
                {playing ? (
                  <path className="halt" d="M5.5 3.5v9M10.5 3.5v9" />
                ) : (
                  <path className="go" d="M5 3l8 5-8 5z" />
                )}
              </Icon>
            </button>
            {[-1, 1].map((by) => (
              <button
                key={by}
                type="button"
                className="key bare only"
                aria-label={by < 0 ? "One frame back" : "One frame on"}
                onClick={() => {
                  if (!open?.span) leave();
                  seek(shownAt() + by);
                }}
              >
                <Icon>
                  <path d={by < 0 ? "M10 3.5L5.5 8l4.5 4.5" : "M6 3.5l4.5 4.5L6 12.5"} />
                </Icon>
              </button>
            ))}
            <output ref={clock} suppressHydrationWarning>
              0.0 s / {secs(last + 1)}
            </output>
            <p className="hint">{hint}</p>
            <button
              type="button"
              className="key bare only full"
              aria-label="Full screen"
              onClick={() => player?.requestFullscreen()}
            >
              <Icon>
                <path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" />
              </Icon>
            </button>
            <button
              type="button"
              className="key add"
              aria-label="Note this moment"
              disabled={open !== null || busy}
              onClick={() => {
                begin({ mine: true });
                focus();
              }}
            >
              Note<span>&nbsp;this moment</span>
            </button>
          </div>
          <div className="well line">
            <div className="track">
              <input
                ref={range}
                type="range"
                min={0}
                max={last}
                step={1}
                defaultValue={0}
                aria-label="Moment of the film"
                onChange={(e) => {
                  if (!open?.span) leave();
                  seek(e.target.valueAsNumber);
                }}
              />
              <div className="dots">
                {notes.map((n, k) => {
                  const s = plan.find((p) => p.id === n.scene);
                  const part = (f: number) => `${String((f / (last + 1)) * 100)}%`;
                  return (
                    <button
                      key={n.key}
                      type="button"
                      className={`${n.span ? "long" : ""} ${open?.at === k ? "now" : ""}`}
                      style={
                        n.span && s
                          ? { left: part(s.from), width: part(s.to - s.from) }
                          : { left: part(n.frame + 0.5) }
                      }
                      aria-label={`Note ${String(k + 1)}, at ${secs(n.frame)}`}
                      onClick={() => {
                        edit(k);
                      }}
                    />
                  );
                })}
              </div>
            </div>
            <div className="strip" role="group" aria-label="Scenes">
              {plan.map((s, i) => {
                const out = removed.includes(s.id);
                return (
                  <div
                    key={s.id}
                    className={`${out ? "out" : ""} ${open?.span && open.scene === s.id ? "chosen" : ""} ${i === plan.length - 1 ? "last" : ""}`}
                    style={{ flex: `${String(s.to - s.from)} 0 0` }}
                  >
                    <button
                      type="button"
                      className="scene"
                      aria-pressed={Boolean(open?.span && open.scene === s.id)}
                      aria-label={`Note on ${s.id}, ${secs(s.to - s.from)}`}
                      disabled={busy}
                      onClick={() => {
                        pickScene(s);
                      }}
                    >
                      <span className="still">
                        {near ? (
                          <Still film={still} frame={Math.round(s.from + (s.to - s.from) * 0.7)} />
                        ) : null}
                      </span>
                      <span className="is">
                        <b>{s.id}</b>
                        <i>{secs(s.to - s.from)}</i>
                      </span>
                    </button>
                    {plan.length > 1 ? (
                      <button
                        type="button"
                        className="cut"
                        aria-label={out ? `Put ${s.id} back` : `Remove ${s.id}`}
                        disabled={busy}
                        onClick={() => {
                          cut(s);
                        }}
                      >
                        {out ? <Back /> : <Bin />}
                      </button>
                    ) : null}
                  </div>
                );
              })}
              <div ref={needle} className="now" />
            </div>
          </div>
        </section>

        <aside className="notes" aria-label="Notes">
          <div className="pile">
            <div className="stack">
              <ol ref={list}>
                {notes.map((n, k) => (
                  <li key={n.key} className={`card ${open?.at === k ? "now" : ""}`}>
                    <button
                      type="button"
                      className="note"
                      aria-label={`Edit note ${String(k + 1)}, at ${secs(n.frame)}`}
                      onClick={() => {
                        if (!busy) edit(k);
                      }}
                    >
                      <span className="head">
                        <span className="num">{k + 1}</span>
                        <span className="who">
                          <b>{nameOf(n)}</b> {secs(n.frame)}
                        </span>
                      </span>
                      <span className="text">{n.text}</span>
                      {n.pick && changed(n.pick.look) ? (
                        <span className="about">{went(n.pick.look)}</span>
                      ) : null}
                    </button>
                    {busy ? null : (
                      <button
                        type="button"
                        className="key small only bare gone"
                        aria-label={
                          n.remove ? `Put ${n.scene} back` : `Delete note ${String(k + 1)}`
                        }
                        onClick={() => {
                          drop(k);
                        }}
                      >
                        <Cross />
                      </button>
                    )}
                  </li>
                ))}
              </ol>
              {answers.length ? (
                <div className="last">
                  <p className="lead">What your agent did with your last notes</p>
                  <ol>
                    {answers.map((a, k) => (
                      <li key={k} className="card">
                        <p className="text">{a.text}</p>
                        <div className={`well answer ${a.done ? "" : "kept"}`}>
                          <p className="did">
                            <Icon>
                              <path d={a.done ? "M3.5 8.5l3 3 6-7" : "M4 8h8"} />
                            </Icon>
                            <span>
                              {a.done ? null : <b>Not changed. </b>}
                              {a.did}
                            </span>
                          </p>
                          {a.time.map((t) => (
                            <p key={t} className="time">
                              {t}
                            </p>
                          ))}
                          <div className="feet">
                            <button
                              type="button"
                              className="key small"
                              onClick={() => {
                                leave();
                                seek(a.frame);
                              }}
                            >
                              See {secs(a.frame)}
                            </button>
                            <button
                              type="button"
                              className="key small bare"
                              onClick={() => {
                                leave();
                                seek(a.frame);
                                begin({
                                  frame: a.frame,
                                  scene: sceneAt(plan, a.frame)?.id ?? "sold",
                                  mine: true,
                                });
                                focus();
                              }}
                            >
                              Ask again
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : count ? null : (
                <div className="card blank">
                  <b>What would you change?</b>
                  Stop the film and click it. A card opens next to it, and you say it in your words.
                  A whole scene is one click below.
                </div>
              )}
            </div>
            <div className={`foot card ${!count && answers.length ? "answered" : ""}`}>
              <div className="head">
                <span className="face" aria-hidden="true">
                  {Array.from({ length: 9 }, (_, i) => (
                    <i key={i} />
                  ))}
                </span>
                <p className="who">
                  <b>Your agent</b> <span>{doing}</span>
                </p>
              </div>
              <p className="said" role={demo ? undefined : "status"}>
                {said}
              </p>
              <div className="feet">
                {count ? null : (
                  <button
                    type="button"
                    className="key bare"
                    disabled={open !== null || phase === "fine"}
                    onClick={() => {
                      set((s) => ({
                        ...s,
                        phase: "fine",
                        said: "Sent. Tell your agent when you want the final video.",
                      }));
                    }}
                  >
                    I wouldn’t change anything
                  </button>
                )}
                <button
                  type="button"
                  className={`key main send ${press === "send" ? "pressed" : ""}`}
                  disabled={!count || busy}
                  onClick={() => void send()}
                >
                  {count ? `Send ${String(count)} ${count > 1 ? "notes" : "note"}` : "Send"}
                </button>
              </div>
            </div>
          </div>
        </aside>

        {open ? (
          <form
            key={open.key}
            ref={pop}
            className={`compose card ${holding ? "away" : ""}`}
            noValidate
            aria-label="Note"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <div className="head">
              <span className="num">{(open.at ?? count) + 1}</span>
              <p className="who">
                <b>{nameOf(open)}</b>
                <span>
                  {open.pick && changed(open.pick.look) ? went(open.pick.look) : secs(open.frame)}
                </span>
              </p>
              <button
                type="button"
                className="key small only bare"
                aria-label="Close without saving"
                onClick={close}
              >
                <Cross />
              </button>
            </div>
            <textarea
              ref={words}
              className={`well ${demo ? "live" : ""}`}
              rows={2}
              maxLength={600}
              aria-label="What to change"
              value={open.text}
              placeholder={
                open.span
                  ? "Do this scene another way"
                  : open.pick && changed(open.pick.look)
                    ? "Anything else about it? You can leave this empty"
                    : "Hold this longer"
              }
              onChange={(e) => {
                const text = e.target.value;
                set((s) => (s.open ? { ...s, open: { ...s.open, text, mine: true } } : s));
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  save();
                }
              }}
            />
            <div className="feet">
              {open.pick ? (
                <>
                  <label title="Size">
                    <Icon>
                      <path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5l-4.5 4.5M2.5 13.5l4.5-4.5" />
                    </Icon>
                    <input
                      type="number"
                      aria-label="Size, in percent"
                      min={20}
                      max={400}
                      step={5}
                      key={`size-${String(holding || demo)}-${String(changed(open.pick.look))}`}
                      {...(holding || demo
                        ? { value: Math.round(size * 100), readOnly: true }
                        : { defaultValue: Math.round(size * 100) })}
                      onChange={field((l, v) => ({ ...l, size: v / 100 }), 20, 400)}
                    />
                    %
                  </label>
                  <label title="Turn">
                    <Turn />
                    <input
                      type="number"
                      aria-label="Turn, in degrees"
                      min={-180}
                      max={180}
                      key={`turn-${String(holding)}-${String(changed(open.pick.look))}`}
                      defaultValue={open.pick.look.turn}
                      onChange={field((l, v) => ({ ...l, turn: v }), -180, 180)}
                    />
                    °
                  </label>
                  {changed(open.pick.look) ? (
                    <button
                      type="button"
                      className="key only bare"
                      title="Put it back"
                      aria-label="Put it back"
                      onClick={() => {
                        change(asIs);
                      }}
                    >
                      <Back />
                    </button>
                  ) : null}
                </>
              ) : null}
              {open.span ? (
                <button
                  type="button"
                  className="key bare"
                  onClick={() => {
                    const s = plan.find((p) => p.id === open.scene);
                    close();
                    if (s) cut(s);
                  }}
                >
                  <Bin />
                  Remove
                </button>
              ) : null}
              <button className={`key main keep ${press === "keep" ? "pressed" : ""}`}>
                Save <kbd>↵</kbd>
              </button>
            </div>
          </form>
        ) : null}

        <div ref={hand} className="hand" style={{ opacity: 0 }} aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M4 2l15 11.5-6.8 1L8.5 21z" />
          </svg>
        </div>
      </div>
      <p className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-1 text-small text-on-accent/65">
        <span>
          {demo
            ? "It is playing by itself. Click anywhere in it to take over."
            : "The film is live and yours to change. No agent is listening here: the page answers short asks."}
        </span>
        <button
          type="button"
          className="hit cursor-pointer text-on-accent underline decoration-on-accent/30 underline-offset-4 disabled:opacity-0"
          disabled={demo || busy}
          onClick={again}
        >
          {reduce ? "Start over" : "Show me again"}
        </button>
      </p>
    </div>
  );
}

const pinAt = (x: number, y: number): CSSProperties => ({
  left: `${String((x / W) * 100)}%`,
  top: `${String((y / H) * 100)}%`,
});
