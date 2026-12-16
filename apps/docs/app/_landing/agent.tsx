import { Fragment } from "react";
import { CopyButton } from "./copy-button";
import { AgentAtWork, Mark } from "./agent-at-work";
import { tile } from "./ui";

const SETUP = "npx -y mgv setup";
const CLAUDE = "claude mcp add mgv -- npx -y mgv";
const CONFIG = `{
  "mcpServers": {
    "mgv": {
      "command": "npx",
      "args": ["-y", "mgv"]
    }
  }
}
`;
/** The agents that take the config file, by their marks. */
const others = [
  { name: "Cursor", mark: "/agents/cursor.svg" },
  { name: "Claude Desktop", mark: "/agents/claude.svg" },
  { name: "Codex", mark: "/agents/openai.svg" },
];
const ASK = "Make a 30 second motion graphics film from https://your-site.com";

/** One line of the terminal: what it is for, as a comment, then the line to copy. */
function Line({ why, prompt, text }: { why: string; prompt: "$" | ">"; text: string }) {
  return (
    <div className="flex flex-col gap-2">
      {/* The button sits by the comment, so the line below has the whole width. */}
      <div className="flex items-center justify-between gap-4">
        <p className="font-mono text-small text-subtle"># {why}</p>
        <CopyButton text={text} variant="link" />
      </div>
      <p className="font-mono text-[14px] leading-relaxed text-text sm:text-[16px]">
        <span className="text-code-function select-none">{prompt} </span>
        {/* Lines wrap between words only, never at a word's own hyphens. */}
        {text.split(" ").map((word, i) => (
          <Fragment key={i}>
            {i ? " " : null}
            <span className="whitespace-nowrap">{word}</span>
          </Fragment>
        ))}
      </p>
    </div>
  );
}

/** What your agent does, in its own card. */
export function Agent() {
  return <AgentAtWork />;
}

/** The MCP config, in the terminal's colors: keys red, strings green. */
function Config() {
  const k = "text-code-property";
  const v = "text-success";
  return (
    <pre className="min-w-0 overflow-hidden font-mono text-[14px] leading-relaxed text-muted sm:text-[15px]">
      {"{\n  "}
      <span className={k}>&quot;mcpServers&quot;</span>
      {": {\n    "}
      <span className={k}>&quot;mgv&quot;</span>
      {": {\n      "}
      <span className={k}>&quot;command&quot;</span>: <span className={v}>&quot;npx&quot;</span>
      {",\n      "}
      <span className={k}>&quot;args&quot;</span>: [<span className={v}>&quot;-y&quot;</span>,{" "}
      <span className={v}>&quot;mgv&quot;</span>]{"\n    }\n  }\n}"}
    </pre>
  );
}

/** Everything to start, as one terminal: three lines in order, each saying what it is for. */
export function Install() {
  return (
    <div className={`${tile} flex min-w-0 flex-col overflow-hidden`}>
      {/* One copy for both commands, in the order they run. */}
      <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-3 sm:px-8">
        <p className="font-mono text-small text-subtle">terminal</p>
        <CopyButton text={`${SETUP}\n${CLAUDE}`} label="Copy all" />
      </div>
      <div className="flex flex-col gap-7 p-5 sm:gap-8 sm:p-8">
        <Line why="Once: the browser it renders with, 140 MB" prompt="$" text={SETUP} />
        <Line why="Add the tool to Claude Code" prompt="$" text={CLAUDE} />
        <Line why="Then, in your agent" prompt=">" text={ASK} />
      </div>
      {/* Other agents take a config file instead: one click away, not in the way. */}
      <details className="group border-t border-border">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-body text-muted transition-colors duration-(--duration-fast) ease-out hover:text-text sm:px-8 [&::-webkit-details-marker]:hidden">
          {/* The agents by their marks; their names are there for screen readers and on hover. */}
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-2.5">
              {others.map((a) => (
                <span key={a.name} title={a.name} className="grid size-5 place-items-center">
                  <Mark src={a.mark} className="size-4.5" />
                  <span className="sr-only">{a.name}</span>
                </span>
              ))}
            </span>
            <span>or any MCP agent</span>
          </span>
          <span
            aria-hidden="true"
            className="font-mono text-subtle transition-transform duration-(--duration-fast) ease-out group-open:rotate-45"
          >
            +
          </span>
        </summary>
        <div className="flex flex-col gap-4 px-5 pb-6 sm:px-8">
          <div className="flex items-center justify-between gap-4">
            <p className="font-mono text-small text-subtle">
              # Add to your agent&apos;s MCP config
            </p>
            <CopyButton text={CONFIG} variant="link" />
          </div>
          <Config />
          <p className="text-small text-pretty text-subtle">
            VS Code and Codex take another shape: see{" "}
            <a
              href="https://www.npmjs.com/package/mgv"
              className="text-muted underline decoration-border-strong underline-offset-2 transition-colors duration-(--duration-fast) ease-out hover:text-text"
            >
              the README
            </a>
            .
          </p>
        </div>
      </details>
    </div>
  );
}
