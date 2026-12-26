// Where the person will publish a film: one app, several, or none, which is how every film starts.
// They choose it on the draft's page, or say it in the chat; it is kept with the film, sealed, and
// the next draft keeps what must be read out of what those apps cover.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PUBLISH_APP_IDS, knownApps, publishApps, type PublishAppId } from "@repo/tokens";
import { z } from "zod";
import { seal, sealed } from "./seal.ts";
import { writeWhole } from "./files.ts";

export const Apps = z.array(z.enum(PUBLISH_APP_IDS)).max(PUBLISH_APP_IDS.length);

type Kept = { apps: PublishAppId[]; at: string; by: "page" | "chat"; seal: string };

const appsFile = (workDir: string, name: string) => join(workDir, name, "publish.json");
const statement = (name: string, k: Omit<Kept, "seal">) =>
  `publish:${name}:${k.at}:${k.by}:${k.apps.join()}`;

/** Records where they will publish it, as they last said. */
export function saveApps(
  workDir: string,
  name: string,
  apps: readonly string[],
  by: Kept["by"],
): PublishAppId[] {
  const kept = { apps: knownApps(apps), at: new Date().toISOString(), by };
  mkdirSync(join(workDir, name), { recursive: true });
  writeWhole(
    appsFile(workDir, name),
    JSON.stringify({ ...kept, seal: seal(statement(name, kept)) }, null, 2) + "\n",
  );
  return kept.apps;
}

/** Where the person will publish it, by id; none unless they said so. */
export function appsOf(workDir: string, name: string): PublishAppId[] {
  const file = appsFile(workDir, name);
  if (!existsSync(file)) return [];
  try {
    const { seal: mark, ...kept } = JSON.parse(readFileSync(file, "utf8")) as Kept;
    return sealed(statement(name, kept), mark) ? knownApps(kept.apps) : [];
  } catch {
    return [];
  }
}

/** When they last said it for this film, by the clock; null when they never did. */
export function appsSaidAt(workDir: string, name: string): string | null {
  const file = appsFile(workDir, name);
  if (!existsSync(file)) return null;
  try {
    const { seal: mark, ...kept } = JSON.parse(readFileSync(file, "utf8")) as Kept;
    return sealed(statement(name, kept), mark) ? kept.at : null;
  } catch {
    return null;
  }
}

export const appNames = (apps: readonly string[]): string[] =>
  knownApps(apps).map((id) => publishApps[id].name);
