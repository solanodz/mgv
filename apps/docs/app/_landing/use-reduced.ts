"use client";
import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const mq = matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => {
    mq.removeEventListener("change", cb);
  };
};

/**
 * Whether the reader asked for less motion. It answers "no" until the page is hydrated, like the
 * server did: answering early draws another page than the one sent, and React then throws the
 * whole document away, the saved theme with it.
 */
export function useReduced(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(QUERY).matches,
    () => false,
  );
}
