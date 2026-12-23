import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Machine } from "./machine";
import "./proposals.css";
import { Rehearsal } from "./rehearsal";
import { Slate } from "./slate";
import { Switcher } from "./switcher";
import { Window } from "./window";
import { Words } from "./words";

export const metadata: Metadata = {
  title: "Propuestas",
  robots: { index: false, follow: false },
};

const proposals: { name: string; idea: string; draw: ReactNode }[] = [
  {
    name: "La máquina",
    idea: "Un aparato que hace una sola cosa: escribís tu página, elegís la tecla de tu agente y sale impreso lo que tenés que pegar.",
    draw: <Machine />,
  },
  {
    name: "La claqueta",
    idea: "Completás la claqueta de tu propia película. El golpe que arranca la toma es el que copia el comando.",
    draw: <Slate />,
  },
  {
    name: "El ensayo",
    idea: "Tenés acá la charla que vas a tener con tu agente: contestás y ves cómo se llega a la película antes de instalar nada.",
    draw: <Rehearsal />,
  },
  {
    name: "El navegador",
    idea: "Escribís la dirección donde siempre se escriben. Con Enter, una página de ejemplo se desarma y se vuelve película.",
    draw: <Window />,
  },
  {
    name: "Las palabras",
    idea: "Nada más que lo que le decís a tu agente, en grande. Todo el texto es el botón de copiar.",
    draw: <Words />,
  },
];

/** Internal: ways the landing's "Make a film from…" could be, to pick one. Nothing links here. */
export default function Proposals() {
  return (
    <main id="main" className="overflow-x-clip">
      <h1 lang="es" className="sr-only">
        Propuestas para la sección de inicio
      </h1>
      {proposals.map((p, i) => (
        <article key={p.name} id={`propuesta-${String(i + 1)}`}>
          <header
            lang="es"
            className="flex flex-col gap-1 border-y border-[#ffffff30] bg-[#1b1b1b] px-4 py-4 text-[#fff] sm:flex-row sm:items-baseline sm:gap-5 sm:px-8"
          >
            <p className="shrink-0 text-label">
              {i + 1}. {p.name}
            </p>
            <p className="max-w-[90ch] text-small text-pretty text-[#fff]/75">{p.idea}</p>
          </header>
          {p.draw}
        </article>
      ))}
      <Switcher />
    </main>
  );
}
