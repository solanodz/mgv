import Link from "next/link";
import { PointTool } from "./point-tool";
import { heading } from "./ui";

/** Changing a draft by pointing at it: the tool itself, large, over a film that can be changed. */
export function Point() {
  return (
    // The white frame the camera flew into.
    <section
      id="change"
      aria-labelledby="change-title"
      className="scroll-mt-4 bg-accent px-3 pt-24 pb-16 text-on-accent [--focus:var(--on-accent)] sm:px-6 sm:pt-32 sm:pb-24"
    >
      <div className="mx-auto flex w-full max-w-[1560px] flex-col gap-10 sm:gap-14">
        <div className="flex flex-col justify-between gap-6 px-1 lg:flex-row lg:items-end lg:gap-16">
          <h2
            id="change-title"
            className={`${heading} text-[clamp(2.75rem,7.4vw,7.5rem)] leading-[0.94] tracking-[-0.045em]`}
          >
            Point at what
            <br />
            you’d change.
          </h2>
          <div className="flex max-w-[40ch] flex-col gap-4 text-body-lg text-pretty lg:pb-2">
            <p>
              This is the page where you watch a draft. Click anything in it, drag it, resize it or
              say what you want. Your agent makes the next draft.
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
