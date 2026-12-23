import type { Metadata } from "next";
import { heading } from "../_landing/ui";

export const metadata: Metadata = {
  title: "Íconos realistas",
  robots: { index: false, follow: false },
};

/** Where an object is in its sheet, in px: x, y, width, height. */
type Cut = [number, number, number, number];
type Look = { name: string; idea: string; sheet: string; tall: number; cuts: Cut[] };

/** In each: clapper, letters, reel, pointer, lens, screen. */
const looks: Look[] = [
  {
    name: "Usado",
    idea: "Equipo de cine de verdad, con años encima: madera gastada, pintura saltada, vidrio y metal.",
    sheet: "/icons-real/usado.webp",
    tall: 683,
    cuts: [
      [55, 55, 295, 295],
      [380, 375, 280, 250],
      [380, 70, 285, 290],
      [50, 385, 305, 235],
      [700, 75, 265, 240],
      [720, 355, 225, 275],
    ],
  },
  {
    name: "Mecanizado",
    idea: "Piezas de precisión nuevas: aluminio fresado, negro anodizado, tornillos y una sola tecla naranja.",
    sheet: "/icons-real/metal.webp",
    tall: 683,
    cuts: [
      [65, 55, 225, 255],
      [370, 400, 285, 205],
      [395, 55, 235, 255],
      [85, 380, 195, 245],
      [720, 80, 240, 215],
      [720, 385, 250, 235],
    ],
  },
  {
    name: "Papel",
    idea: "Esculturas de papel cortado y plegado a mano, con luz rasante. La página vuelta objeto.",
    sheet: "/icons-real/papel.webp",
    tall: 666,
    cuts: [
      [135, 10, 345, 205],
      [760, 428, 230, 225],
      [565, 10, 310, 210],
      [565, 230, 255, 205],
      [185, 215, 270, 225],
      [400, 460, 260, 185],
    ],
  },
  {
    name: "Cristal",
    idea: "Bloques de cristal tallado: casi todo es negro y la luz dibuja solo los bordes.",
    sheet: "/icons-real/cristal.webp",
    tall: 666,
    cuts: [
      [100, 15, 270, 210],
      [115, 445, 500, 210],
      [675, 10, 240, 220],
      [690, 250, 200, 190],
      [120, 235, 220, 205],
      [655, 445, 270, 200],
    ],
  },
];

/** From the middle of the hero, in % of it, and the width in % too. */
const places = [
  { x: -39, y: -27, w: 17 },
  { x: 38, y: -29, w: 18 },
  { x: -36, y: 31, w: 16 },
  { x: 35, y: 30, w: 12.5 },
  { x: -13, y: 40, w: 9.5 },
  { x: 13, y: -40, w: 9 },
];

function Piece({ look, i }: { look: Look; i: number }) {
  const cut = look.cuts[i];
  const at = places[i];
  if (!cut || !at) return null;
  const [x, y, w, h] = cut;
  return (
    <span
      aria-hidden="true"
      className="absolute -translate-1/2 mix-blend-lighten contrast-[1.16]"
      style={{
        left: `${String(50 + at.x)}%`,
        top: `${String(50 + at.y)}%`,
        width: `${String(at.w)}%`,
        aspectRatio: `${String(w)} / ${String(h)}`,
        backgroundImage: `url(${look.sheet})`,
        backgroundSize: `${String((1024 / w) * 100)}% ${String((look.tall / h) * 100)}%`,
        backgroundPosition: `${String((x / (1024 - w)) * 100)}% ${String((y / (look.tall - h)) * 100)}%`,
      }}
    />
  );
}

export default function Page() {
  return (
    <main className="bg-black text-white">
      {looks.map((look, n) => (
        <section key={look.name} id={String(n + 1)} className="border-b border-white/20 pb-20">
          <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1 bg-white/10 px-4 py-4 sm:px-8">
            <b>{`${String(n + 1)}. ${look.name}`}</b>
            <span className="text-small opacity-75">{look.idea}</span>
          </p>
          <div className="relative grid aspect-[16/10] w-full place-items-center overflow-hidden">
            {look.cuts.map((_, i) => (
              <Piece key={i} look={look} i={i} />
            ))}
            <h2
              className={`${heading} relative text-center text-[7.6vw] leading-[1.02] tracking-[-0.04em]`}
            >
              Motion graphics
              <br />
              from your web page
            </h2>
          </div>
          <img
            src={look.sheet}
            alt={`Los seis objetos en el estilo ${look.name}`}
            width={1024}
            height={look.tall}
            className="mx-auto mt-10 w-full max-w-[1200px]"
          />
        </section>
      ))}
    </main>
  );
}
