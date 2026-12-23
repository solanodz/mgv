import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { things, type Maker } from "../_landing/things";
import { Glyphs } from "./glyphs";
import "./icons-demo.css";
import { Layers } from "./layers";
import { Paper, Stocks } from "./paper";
import { Scan } from "./scan";
import { Shutter } from "./shutter";
import { Switcher } from "./switcher";

export const metadata: Metadata = {
  title: "Estilos de los íconos",
  robots: { index: false, follow: false },
};

type Look = {
  name: string;
  idea: string;
  draw: (of: Maker, small?: boolean) => ReactNode;
  /** Its things next to the hero's, whose places are for solid ones. */
  scale: number;
  /** Degrees it leans in the hero. */
  lean: number;
};

const looks: Look[] = [
  {
    name: "Despiece",
    idea: "Cada objeto desarmado en láminas sobre un mismo eje, con su medida, como mgv desarma tu página.",
    draw: (of) => <Layers of={of} />,
    scale: 1.15,
    lean: 0,
  },
  {
    name: "Obturador",
    idea: "Todos los cuadros de su propio movimiento en una sola imagen. Donde dos se cruzan, el negro se vuelve blanco.",
    draw: (of) => <Shutter of={of} />,
    scale: 1.2,
    lean: 0,
  },
  {
    name: "Tipografía",
    idea: "Objetos hechos solo con letras y signos de las fuentes del sitio. El rollo es una O, la perilla es una Q.",
    draw: (of) => <Glyphs of={of} />,
    scale: 1,
    lean: 1,
  },
  {
    name: "Recorte",
    idea: "La página cortada con tijera: papel liso, papel impreso y una sola hoja naranja.",
    draw: (of) => <Paper of={of} />,
    scale: 1.05,
    lean: 1,
  },
  {
    name: "Barrido",
    idea: "Sin contornos: solo las líneas de un tubo de video que se levantan al pasar por el objeto, como en los primeros motion graphics.",
    draw: (of, small) => <Scan of={of} rows={small ? 40 : 52} />,
    scale: 1.12,
    lean: 0,
  },
];

const names: Record<Maker, string> = {
  clapper: "Claqueta",
  address: "Dirección",
  strip: "Tira de película",
  letters: "Tipografía",
  reel: "Rollo",
  page: "Página en partes",
  pin: "Nota",
  player: "La película",
  cursor: "Cursor",
  words: "Sus palabras",
  toggle: "Un componente",
  ampersand: "Su tipografía",
  swatches: "Sus colores",
  invoice: "Una tarjeta",
  picture: "Sus imágenes",
  curve: "Cómo se mueve",
  story: "La historia",
  bubble: "Lo que pedís",
  dial: "Perilla",
  sketches: "Dos bocetos",
  keyframe: "Keyframe",
  megaphone: "Megáfono",
  terminal: "Tu agente",
  braces: "Código",
  check: "Chequeo",
  lens: "Lente",
  timeline: "Línea de tiempo",
};

/** The landing's title with the look's nine things in their real places. Not a word of it is real. */
function Hero({ look }: { look: Look }) {
  return (
    <div className="demo-hero" role="img" aria-label={`El inicio con el estilo ${look.name}`}>
      {things
        .filter((t) => t.stop === 0)
        .map((t) => {
          const at = (p: { x: number; y: number; w: number }) => [
            p.x + 50,
            p.y + 50,
            p.w * look.scale,
          ];
          const [x, y, w] = at(t);
          const [px, py, pw] = t.phone ? at(t.phone) : [];
          return (
            <div
              key={t.make}
              className={`demo-thing ${t.phone ? "" : "demo-wide"}`}
              style={
                {
                  "--x": `${String(x)}%`,
                  "--y": `${String(y)}%`,
                  "--w": `${String(w)}cqw`,
                  "--px": `${String(px ?? 0)}%`,
                  "--py": `${String(py ?? 0)}%`,
                  "--pw": `${String(pw ?? 0)}cqw`,
                  rotate: `${String(look.lean * (t.x > 0 ? 5 : -5))}deg`,
                } as CSSProperties
              }
            >
              {look.draw(t.make, true)}
            </div>
          );
        })}
      <div className="demo-title" aria-hidden="true">
        <p className="demo-big">Motion graphics from your web page</p>
        <p className="demo-sub">
          Give your agent a URL. Your words, type, colors and components become a film that moves,
          and you pick how, beat by beat.
        </p>
        <p className="demo-key">Set up with your agent</p>
      </div>
    </div>
  );
}

/** Internal: looks for the things that float on the landing, all of them still, to pick one. */
export default function IconsDemo() {
  return (
    <main id="main" className="overflow-x-clip pb-24">
      <h1 lang="es" className="sr-only">
        Estilos para los íconos
      </h1>
      <Stocks />
      {looks.map((look, i) => (
        <article key={look.name} id={`estilo-${String(i + 1)}`} lang="es">
          <header className="flex flex-col gap-1 border-y border-border-strong bg-surface-raised px-4 py-4 sm:flex-row sm:items-baseline sm:gap-5 sm:px-8">
            <h2 className="shrink-0 text-label">
              {i + 1}. {look.name}
            </h2>
            <p className="max-w-[100ch] text-small text-pretty text-muted">{look.idea}</p>
          </header>
          <Hero look={look} />
          <ul className="demo-grid">
            {things.map((t) => (
              <li key={t.make}>
                <div className="demo-icon">{look.draw(t.make)}</div>
                <p className="text-small text-muted">{names[t.make]}</p>
              </li>
            ))}
          </ul>
        </article>
      ))}
      <Switcher />
    </main>
  );
}
