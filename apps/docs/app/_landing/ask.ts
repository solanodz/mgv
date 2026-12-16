/**
 * What a person says to their agent, around their page's address. It names the tool, has the
 * agent ask what the page can't tell it, and keeps every choice with the person. The landing puts
 * it between single quotes in a command, so it can't have an apostrophe.
 */
export const ask = {
  before: "Use mgv to make a motion graphics film from https://",
  after:
    ". Before you start, ask me how long it should be, in which format, and if I have music. Show me the options at each step and wait for me to pick. Render the final only when I say so.",
} as const;
