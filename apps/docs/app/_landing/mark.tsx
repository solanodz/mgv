/** Agents it runs in. Marks from Simple Icons (CC0), drawn in the page's ink. */
export const agents = [
  { name: "Claude Code", mark: "/agents/claude.svg" },
  { name: "Codex", mark: "/agents/openai.svg" },
  { name: "Cursor", mark: "/agents/cursor.svg" },
] as const;

export function Mark({ src, className = "size-5" }: { src: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`${className} bg-text`}
      style={{
        maskImage: `url(${src})`,
        maskSize: "contain",
        maskRepeat: "no-repeat",
        maskPosition: "center",
      }}
    />
  );
}
