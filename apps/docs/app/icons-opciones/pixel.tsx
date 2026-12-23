/** Each piece, one character per pixel: W white, g gray, k black, b black that stands out, o white that stands out most. */
const wheel = Array.from({ length: 17 }, (_, r) =>
  Array.from({ length: 17 }, (_, c) => {
    const [x, y] = [c - 8, r - 8];
    const far = Math.hypot(x, y);
    if (far > 8.4) return ".";
    if (far > 6.6) return "W";
    if (far < 1.2) return "o";
    if (far < 2.9) return "W";
    return Math.abs(x) < 1 || Math.abs(Math.abs(x) * 0.58 - Math.abs(y)) < 0.8 ? "W" : "k";
  }).join(""),
);

export const pixels = {
  clapper: [
    "..............bWW",
    "..........bbWWWbb",
    "......bbWWWbbbWW.",
    "..bbWWWbbbWWW....",
    "WWWbbbWWW........",
    "WWWWWW...........",
    "WWbbbWWWbbbWWWbbb",
    "WbbbWWWbbbWWWbbbW",
    "WWWWWWWWWWWWWWWWW",
    "WkkkkkkkkkkkkkkkW",
    "WkggggggkkggggkkW",
    "WkkkkkkkkkkkkkkkW",
    "WkgggkkgggkkookkW",
    "WkkkkkkkkkkkookkW",
    "WkkkkkkkkkkkkkkkW",
    "WWWWWWWWWWWWWWWWW",
  ],
  letters: [
    "...WWW............",
    "...WWW............",
    "..WWWWW...........",
    "..WW.WW...........",
    "..WW.WW....ooooo..",
    ".WWW.WWW..ooooooo.",
    ".WW...WW.......oo.",
    ".WWWWWWW...oooooo.",
    "WWWWWWWWW.ooooooo.",
    "WWW...WWW.oo...oo.",
    "WW.....WW.ooooooo.",
    "WW.....WW..oooo.oo",
  ],
  reel: wheel,
  player: [
    "WWWWWWWWWWWWWWWWWWW",
    "WkkkkkkkkkkkkkkkkkW",
    "WkkkkkkkkkkkkkkkkkW",
    "WkkkkkkWWkkkkkkkkkW",
    "WkkkkkkWWWWkkkkkkkW",
    "WkkkkkkWWWWWWkkkkkW",
    "WkkkkkkWWWWkkkkkkkW",
    "WkkkkkkWWkkkkkkkkkW",
    "WkkkkkkkkkkkkkkkkkW",
    "WkkkkkkkkkkkkkkkkkW",
    "WkooooooooogggggkkW",
    "WkkkkkkkkkkkkkkkkkW",
    "WWWWWWWWWWWWWWWWWWW",
  ],
  page: [
    "WWWWWWWWWWWWWWW",
    "WoWgWgWWWWWWWWW",
    "WWWWWWWWWWWWWWW",
    "WkkkkkkkkkkkkkW",
    "WkWWWWWkkggggkW",
    "WkWWWWWkkgWWgkW",
    "WkkkkkkkkgWWgkW",
    "WkggggkkkggggkW",
    "WkkkkkkkkkkkkkW",
    "WkgggkkkkkkkkkW",
    "WkkkkkkkkkkkkkW",
    "WkoooookkkkkkkW",
    "WkoooookkkkkkkW",
    "WkkkkkkkkkkkkkW",
    "WWWWWWWWWWWWWWW",
  ],
  cursor: [
    "W...........",
    "WW..........",
    "WWW.........",
    "WWWW........",
    "WWWWW.......",
    "WWWWWW......",
    "WWWWWWW.....",
    "WWWWWWWW....",
    "WWWWWWWWW...",
    "WWWWWWWWWW..",
    "WWWWWWWWWWW.",
    "WWWWWWW.....",
    "WWW.WWWW....",
    "WW..WWWW....",
    "W....WWWW...",
    ".....WWWW...",
    "......WW....",
  ],
};

export type Piece = keyof typeof pixels;

/** Its front, its top and its side, and how far it stands out. */
const paint = {
  W: { front: "#f4f4f2", top: "#ffffff", side: "#8f8f92", tall: 3 },
  g: { front: "#8b8b90", top: "#b5b5b9", side: "#4c4c51", tall: 2.2 },
  k: { front: "#1b1b1e", top: "#37373c", side: "#0d0d0f", tall: 1.4 },
  b: { front: "#26262a", top: "#48484e", side: "#121214", tall: 3 },
  o: { front: "#f4f4f2", top: "#ffffff", side: "#8f8f92", tall: 3.6 },
};

type Dot = { x: number; y: number; of: (typeof paint)[keyof typeof paint] };
const dots = (piece: Piece): Dot[] =>
  pixels[piece].flatMap((row, y) =>
    Array.from(row).flatMap((c, x) =>
      c in paint ? [{ x, y, of: paint[c as keyof typeof paint] }] : [],
    ),
  );

/** Flat, with the air between its squares that the logo has. */
export function Flat({ piece }: { piece: Piece }) {
  const [w, h] = [pixels[piece][0]?.length ?? 1, pixels[piece].length];
  return (
    <svg viewBox={`0 0 ${String(w)} ${String(h)}`} className="block w-full" aria-hidden="true">
      {dots(piece).map(({ x, y, of }) => (
        <rect
          key={`${String(x)} ${String(y)}`}
          x={x + 0.06}
          y={y + 0.06}
          width={0.88}
          height={0.88}
          fill={of.front}
        />
      ))}
    </svg>
  );
}

/** Each pixel a block, seen from the left and from above. */
export function Solid({ piece }: { piece: Piece }) {
  const [w, h] = [pixels[piece][0]?.length ?? 1, pixels[piece].length];
  const lean = 0.2;
  const at = (x: number, y: number, z: number) =>
    `${(x * 0.95 + z * 0.42).toFixed(2)},${(y + (w - x) * lean + z * 0.3).toFixed(2)}`;
  const g = 0.035;
  // What is to the left and above is nearer, so it goes last.
  const order = dots(piece).sort((a, b) => b.x - a.x || b.y - a.y);
  return (
    <svg
      viewBox={`-0.2 -0.2 ${(w * 0.95 + 1.9).toFixed(2)} ${(h + w * lean + 1.6).toFixed(2)}`}
      className="block w-full"
      aria-hidden="true"
    >
      {order.map(({ x, y, of }) => {
        const [l, r, t, b, z] = [x + g, x + 1 - g, y + g, y + 1 - g, of.tall];
        return (
          <g key={`${String(x)} ${String(y)}`}>
            <polygon
              points={[at(l, t, 0), at(l, t, z), at(l, b, z), at(l, b, 0)].join(" ")}
              fill={of.side}
            />
            <polygon
              points={[at(l, t, 0), at(r, t, 0), at(r, t, z), at(l, t, z)].join(" ")}
              fill={of.top}
            />
            <polygon
              points={[at(l, t, z), at(r, t, z), at(r, b, z), at(l, b, z)].join(" ")}
              fill={of.front}
            />
          </g>
        );
      })}
    </svg>
  );
}
