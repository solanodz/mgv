import Link from "next/link";
import { PointTool } from "./point-tool";
import { heading } from "./ui";

/** Changing a draft by pointing at it: the tool itself, large, over a film that can be changed. */
export function Point() {
  return (
    <section
      id="change"
      aria-labelledby="change-title"
      className="scroll-mt-4 bg-accent px-3 pt-24 pb-16 text-on-accent [--focus:var(--on-accent)] sm:px-6 sm:pt-32 sm:pb-24"
    >
      <div className="mx-auto flex w-full max-w-[1560px] flex-col gap-10 sm:gap-14">
        <div className="flex flex-col gap-5 px-1 sm:gap-6">
          <h2
            id="change-title"
            className={`${heading} text-[clamp(1.25rem,6.400vw,5.5rem)] leading-none whitespace-nowrap tracking-[-0.045em]`}
          >
            You’re <span className="text-pick">between</span> every frame.
          </h2>
          <div className="flex flex-col gap-4 text-body-lg">
            <p className="max-w-[46rem] text-balance">
              Your agent makes the video, and you step in between drafts. Click anything in this
              one, drag it, resize it or say what you want. Your agent makes the next.
            </p>
            <Link
              href="/docs/render#changes"
              className="hit w-fit underline decoration-on-accent/30 underline-offset-4 transition-[text-decoration-color] duration-200 ease-out hover:decoration-on-accent"
            >
              Everything you can change
            </Link>
          </div>
        </div>
        <PointTool />
      </div>
    </section>
  );
}
