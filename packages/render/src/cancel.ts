// Stopping a render halfway: when the client gives up on a tool, its work stops too, instead of
// going on beside the next try.
import type { CancelSignal } from "@remotion/renderer";
import { PlainError } from "./plain-error.js";

const STOPPED = "Stopped before it was done.";

/** Throws when what is running was asked to stop. */
export function goOn(signal?: AbortSignal): void {
  if (signal?.aborted)
    throw signal.reason instanceof PlainError ? signal.reason : new PlainError(STOPPED);
}

/** An AbortSignal as the renderer takes it, to spread into its options. */
export function cancelOf(signal?: AbortSignal): { cancelSignal?: CancelSignal } {
  if (!signal) return {};
  return {
    cancelSignal: (stop) => {
      if (signal.aborted) stop();
      else signal.addEventListener("abort", stop, { once: true });
    },
  };
}

/** Runs `work`, and says it was stopped, not that it broke, when it fails because of a stop. */
export async function stoppable<T>(
  signal: AbortSignal | undefined,
  work: () => Promise<T>,
): Promise<T> {
  goOn(signal);
  try {
    return await work();
  } catch (e) {
    goOn(signal);
    throw e;
  }
}
