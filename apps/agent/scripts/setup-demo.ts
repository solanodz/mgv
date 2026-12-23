// Plays the setup screen with a made-up download, to look at it: nothing is installed.
// node apps/agent/scripts/setup-demo.ts [seconds] [fail]
import { setTimeout as wait } from "node:timers/promises";
import { setupScreen } from "../src/setup-screen.ts";
import { VERSION } from "./version.ts";

const [seconds = "3", ending] = process.argv.slice(2);
const steps = Number(seconds) * 20;
const screen = setupScreen(process.stdout, { version: VERSION, package: "cutside" });
for (let i = 1; i <= steps; i++) {
  await wait(50);
  screen.progress(i / steps);
}
if (steps) await wait(300);
if (ending === "fail") screen.fail("The connection was lost.");
else await screen.done("(none, this is a demo)");
