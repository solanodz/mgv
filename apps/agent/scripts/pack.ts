// Builds the installable package in pkg/ and packs it: pnpm --filter @repo/agent package
// - pkg/cli.js: the CLI and server, with every @repo package bundled in.
// - pkg/cutout-macos: the program that takes videos apart on a Mac, when packed on one.
// - pkg/cutter.js: the one that does it on any machine, with the runtime of its models.
// - pkg/render/: the studio, bundled once by Remotion, with the open fonts in its public/.
// - pkg/package.json: what npm installs next to it (the renderer, the browser driver, esbuild, MCP, zod).
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { build } from "esbuild";
import { runTool } from "./run.ts";
import { VERSION } from "./version.ts";

const agent = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(agent, "..", "..");
const studio = join(root, "apps", "studio");
const pkg = join(agent, "pkg");
// Build workspace packages first so the bundle and CLI never pack stale dist/ outputs.
runTool("pnpm", ["--filter", "./packages/*", "build"], { cwd: root, stdio: "inherit" });
rmSync(pkg, { recursive: true, force: true });
mkdirSync(pkg, { recursive: true });

// This machine's folder as the built files may write it: as it is, with the slashes of an address,
// or inside a string of code, where Windows' own are doubled.
const written = [...new Set([JSON.stringify(root).slice(1, -1), root, root.replaceAll("\\", "/")])];

// What npm installs, at the versions this repo is tested with.
const own = JSON.parse(readFileSync(join(agent, "package.json"), "utf8")) as {
  dependencies: Record<string, string>;
};
const render = JSON.parse(
  readFileSync(join(root, "packages", "render", "package.json"), "utf8"),
) as { dependencies: Record<string, string> };
const external = {
  "@modelcontextprotocol/sdk": own.dependencies["@modelcontextprotocol/sdk"],
  "@remotion/renderer": render.dependencies["@remotion/renderer"],
  // Compiles the films. It runs its own binary, so it can't be bundled into cli.js.
  esbuild: own.dependencies.esbuild,
  "puppeteer-core": render.dependencies["puppeteer-core"],
  zod: own.dependencies.zod,
};

// 1. The render bundle. Only the open fonts ship; Satoshi and brand faces are fetched on first use.
const pub = join(pkg, ".public");
mkdirSync(join(pub, "fonts"), { recursive: true });
const require = createRequire(join(studio, "package.json"));
for (const [name, file] of [
  ["@fontsource/funnel-display", "funnel-display-latin-700-normal.woff2"],
  ["@fontsource/geist-mono", "geist-mono-latin-400-normal.woff2"],
] as const) {
  copyFileSync(
    join(dirname(require.resolve(`${name}/package.json`)), "files", file),
    join(pub, "fonts", file),
  );
}
// The film's sound effects (CC0, see their README) ship with it.
cpSync(join(studio, "public", "sfx"), join(pub, "sfx"), { recursive: true });
await bundle({
  entryPoint: join(studio, "src", "index.ts"),
  outDir: join(pkg, "render"),
  publicDir: pub,
  enableCaching: false,
});
// The source maps stay, for the renderer to point at the failing line, but without the source
// itself: the package ships the built code, not the repo's.
for (const file of readdirSync(join(pkg, "render"), { recursive: true, encoding: "utf8" })) {
  if (!file.endsWith(".map")) continue;
  const map = JSON.parse(readFileSync(join(pkg, "render", file), "utf8")) as Record<
    string,
    unknown
  >;
  delete map.sourcesContent;
  writeFileSync(join(pkg, "render", file), JSON.stringify(map));
}
rmSync(pub, { recursive: true });
// Remotion writes this machine's folders into its page and maps: they ship relative to the repo.
for (const file of readdirSync(join(pkg, "render"), { recursive: true, encoding: "utf8" })) {
  if (!/\.(html|js|map)$/.test(file)) continue;
  const path = join(pkg, "render", file);
  const text = readFileSync(path, "utf8");
  const clean = written.reduce((t, w) => t.replaceAll(`${w}/`, "").replaceAll(w, "."), text);
  if (clean !== text) writeFileSync(path, clean);
}

// 2. The CLI.
await build({
  entryPoints: [join(agent, "src", "installed.ts")],
  outfile: join(pkg, "cli.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external: Object.keys(external),
  banner: {
    js: "#!/usr/bin/env node\nimport { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
  define: { PACKAGE_VERSION: JSON.stringify(VERSION) },
  minify: true,
  legalComments: "none",
  logLevel: "warning",
});

// The program that takes videos apart on any machine. Its models are downloaded when they are
// first needed; what runs them, WebAssembly the same everywhere, ships next to it.
const runtime = dirname(
  createRequire(join(root, "packages", "render", "package.json")).resolve("onnxruntime-web"),
);
await build({
  entryPoints: [join(root, "packages", "render", "dist", "cutter.js")],
  outfile: join(pkg, "cutter.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external: ["./ort-wasm-simd-threaded.mjs"],
  minify: true,
  legalComments: "none",
  logLevel: "warning",
});
const RUNTIME = ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"];
for (const file of RUNTIME) copyFileSync(join(runtime, file), join(pkg, file));

// The one for both kinds of Mac, which does it better. Only a Mac can build it: a package packed
// elsewhere uses the other everywhere.
const cutout = join(pkg, "cutout-macos");
if (process.platform === "darwin") {
  const source = join(root, "packages", "render", "native", "cutout.swift");
  const slices = ["arm64", "x86_64"].map((arch) => {
    const out = `${cutout}-${arch}`;
    const target = `${arch}-apple-macos14.0`;
    execFileSync("swiftc", ["-Ounchecked", "-target", target, "-o", out, source], {
      stdio: "inherit",
    });
    return out;
  });
  execFileSync("lipo", ["-create", "-output", cutout, ...slices]);
  for (const s of slices) rmSync(s);
} else {
  console.warn("Not on a Mac: packed without cutout-macos. Don't publish this one.");
}

// The ideas catalogue's pictures, stills of our own landing, sit next to the tool.
cpSync(join(agent, "ideas"), join(pkg, "ideas"), { recursive: true });

// 3. The manifest and a README, then the tarball.
writeFileSync(
  join(pkg, "package.json"),
  JSON.stringify(
    {
      name: "cutside",
      version: VERSION,
      // Its name in the official MCP registry, which checks it against server.json.
      mcpName: "io.github.solanodz/cutside",
      description:
        "Motion graphics films through your agent, from your web page, your videos, your pictures or an idea: an MCP server that works from what you give it, checks every film against rules and renders only after a person approves.",
      type: "module",
      bin: { cutside: "cli.js" },
      files: ["cli.js", "cutter.js", ...RUNTIME, "cutout-macos", "render", "ideas", "LICENSE.md"],
      engines: { node: ">=22.6" },
      dependencies: external,
      license: "MIT",
      homepage: "https://mgv-films.vercel.app",
      repository: { type: "git", url: "git+https://github.com/solanodz/mgv.git" },
      publishConfig: { access: "public" },
    },
    null,
    2,
  ) + "\n",
);
writeFileSync(join(pkg, "README.md"), readFileSync(join(agent, "package", "README.md"), "utf8"));
writeFileSync(
  join(pkg, "LICENSE.md"),
  `${readFileSync(join(root, "LICENSE"), "utf8").trimEnd()}

---

cutter.js and ort-wasm-simd-threaded.* contain ONNX Runtime, Copyright (c) Microsoft Corporation, under the same MIT license.
`,
);
for (const file of readdirSync(pkg, { recursive: true, encoding: "utf8" })) {
  if (!/\.(html|js|map|json|md)$/.test(file)) continue;
  const text = readFileSync(join(pkg, file), "utf8");
  if (written.some((w) => text.includes(w)))
    throw new Error(`${file} still names a folder of this machine (${root}).`);
}
runTool("npm", ["pack", "--pack-destination", agent], { cwd: pkg, stdio: "inherit" });
console.log(`Packed ${join(agent, `cutside-${VERSION}.tgz`)}`);
