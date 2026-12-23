import type { Metadata } from "next";
import { heading } from "../_landing/ui";
import { Flat, Solid, type Piece } from "./pixel";

export const metadata: Metadata = {
  title: "Estilos de íconos",
  robots: { index: false, follow: false },
};

const looks = [
  {
    name: "Set en miniatura",
    idea: "Las piezas de tu página, construidas y filmadas en un set diminuto. Es la única que cuenta sola lo que hace mgv.",
    file: "set",
  },
  {
    name: "Exposición múltiple",
    idea: "Cada pieza, fotografiada en pleno movimiento, con sus posiciones anteriores detrás.",
    file: "exposicion",
  },
  {
    name: "Acetatos",
    idea: "Capas transparentes de animación tradicional: la página separada en partes, lista para moverse.",
    file: "acetato",
  },
  {
    name: "Puntos que giran",
    idea: "Paneles mecánicos de discos blancos y negros. Blanco y negro por naturaleza, y podrían animarse de verdad.",
    file: "puntos",
  },
];

/** Each quarter of a sheet is one object; from the middle of the hero, in %. */
const places = [
  { x: -34, y: -29, w: 27 },
  { x: 34, y: -29, w: 27 },
  { x: -34, y: 31, w: 27 },
  { x: 34, y: 31, w: 27 },
];

const drawn = [
  {
    name: "Pixel con volumen",
    idea: "Cada píxel es un bloque. Sale del logo de mgv, que ya es una grilla, y cada bloque se podría mover solo.",
    Look: Solid,
  },
  {
    name: "Pixel plano",
    idea: "Los mismos dibujos sin volumen, con el aire entre cuadrados que tiene el logo.",
    Look: Flat,
  },
];

const spots: { piece: Piece; x: number; y: number; w: number }[] = [
  { piece: "clapper", x: -37, y: -27, w: 15 },
  { piece: "letters", x: 36, y: -28, w: 17 },
  { piece: "page", x: 1, y: -34, w: 10 },
  { piece: "reel", x: -38, y: 28, w: 13 },
  { piece: "player", x: -4, y: 34, w: 16 },
  { piece: "cursor", x: 36, y: 27, w: 9 },
];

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
            {places.map((at, i) => (
              <span
                key={i}
                aria-hidden="true"
                className="absolute aspect-[512/333] -translate-1/2 mix-blend-lighten contrast-[1.16]"
                style={{
                  left: `${String(50 + at.x)}%`,
                  top: `${String(50 + at.y)}%`,
                  width: `${String(at.w)}%`,
                  backgroundImage: `url(/icons-real/${look.file}.webp)`,
                  backgroundSize: "200% 200%",
                  backgroundPosition: `${String((i % 2) * 100)}% ${String(Math.floor(i / 2) * 100)}%`,
                  maskImage: "radial-gradient(closest-side, #000 82%, transparent)",
                }}
              />
            ))}
            <h2
              className={`${heading} relative text-center text-[6.4vw] leading-[1.02] tracking-[-0.04em]`}
            >
              Motion graphics
              <br />
              from your web page
            </h2>
          </div>
          <img
            src={`/icons-real/${look.file}.webp`}
            alt={`Los cuatro objetos en el estilo ${look.name}`}
            width={1024}
            height={666}
            className="mx-auto mt-10 w-full max-w-[1200px]"
          />
        </section>
      ))}
      {drawn.map(({ name, idea, Look }, n) => (
        <section
          key={name}
          id={String(looks.length + n + 1)}
          className="border-b border-white/20 pb-20"
        >
          <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1 bg-white/10 px-4 py-4 sm:px-8">
            <b>{`${String(looks.length + n + 1)}. ${name}`}</b>
            <span className="text-small opacity-75">{idea}</span>
          </p>
          <div className="relative grid aspect-[16/10] w-full place-items-center overflow-hidden">
            {spots.map(({ piece, x, y, w }) => (
              <span
                key={piece}
                className="absolute -translate-1/2"
                style={{
                  left: `${String(50 + x)}%`,
                  top: `${String(50 + y)}%`,
                  width: `${String(w)}%`,
                }}
              >
                <Look piece={piece} />
              </span>
            ))}
            <h2
              className={`${heading} relative text-center text-[6.4vw] leading-[1.02] tracking-[-0.04em]`}
            >
              Motion graphics
              <br />
              from your web page
            </h2>
          </div>
        </section>
      ))}
    </main>
  );
}
