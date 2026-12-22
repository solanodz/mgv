// The space a film's own words and drawings have where the person will publish it: what is left
// free by the buttons, the name and the description of every app they chose.
import { createContext, createElement, useContext, type ReactElement, type ReactNode } from "react";
import { useVideoConfig } from "remotion";
import { safeAreaFor, type SafeArea } from "@repo/tokens";

export type { SafeArea };

/** The apps the person chose, by id; none unless they did. */
export const PublishedOn = createContext<readonly string[]>([]);

/**
 * What stays under an app because the person put it there or asked for it: it isn't a finding.
 * It takes no room.
 */
export function Covered({ children }: { children: ReactNode }): ReactElement {
  return createElement("div", { "data-gtv-covered": "", style: { display: "contents" } }, children);
}

/** What is covered from each side of the film, in its pixels: all 0 when no app was chosen. */
export function useSafeArea(): SafeArea {
  const { width, height } = useVideoConfig();
  return safeAreaFor(useContext(PublishedOn), width, height);
}
