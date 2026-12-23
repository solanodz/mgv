/**
 * What a person says to their agent, around their page's address. It is only this long because cutside
 * itself tells the agent the rest: to ask for the length, the format and the music, to wait for the
 * person at each step, and to render when they say so (INSTRUCTIONS in apps/agent/src/server.ts).
 * The landing puts it between single quotes in a command, so it can't have an apostrophe.
 */
export const ask = {
  before: "Make a film from https://",
  after: " with cutside.",
} as const;
