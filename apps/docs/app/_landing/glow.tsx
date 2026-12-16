"use client";
import { ShaderBackground, shaderBackgroundTiming } from "@repo/core";
import { useRef } from "react";
import { useProgress } from "./use-progress";

const ms = shaderBackgroundTiming.webLoopMs ?? 16000;

/**
 * The grain shader as light behind a section, in one color: the page's ink.
 * The caller places it and masks its edges; it only moves while it is on screen.
 */
export function Glow({ className = "" }: { className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const { progress } = useProgress(root, { ms, cyclic: true });
  return (
    <div
      ref={root}
      aria-hidden="true"
      className={`glow pointer-events-none absolute isolate ${className}`}
    >
      <ShaderBackground variant="grain" palette="mono" intensity={0.8} progress={progress} />
    </div>
  );
}
