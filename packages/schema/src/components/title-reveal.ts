import { z } from "zod";
import { FORMATS, text, type ComponentMeta } from "../common.js";

export const TitleRevealSchema = z.object({
  text: text(8, "The title."),
  variant: z
    .enum(["blur", "mask", "scramble"])
    .default("blur")
    .describe(
      "`blur`: words that come into focus. `mask`: letters that rise from a mask. `scramble`: characters that resolve from left to right.",
    ),
  align: z.enum(["left", "center"]).default("center").describe("Horizontal alignment."),
  tone: z
    .enum(["default", "accent"])
    .default("default")
    .describe("`accent` paints the last word in the accent color."),
});

export type TitleRevealInput = z.input<typeof TitleRevealSchema>;

export const titleReveal = {
  name: "TitleReveal",
  category: "text",
  role: "lead",
  description:
    "Large title that appears word by word. Use it to open a scene or introduce a concept.",
  whenToUse: ["video opening", "section change"],
  avoid: ["text longer than 8 words"],
  props: TitleRevealSchema,
  defaultDurationInFrames: 75,
  minDurationInFrames: 45,
  layout: "safe",
  defaultPosition: "center",
  formats: FORMATS,
  example: { text: "Custom software", align: "center" },
} as const satisfies ComponentMeta;
