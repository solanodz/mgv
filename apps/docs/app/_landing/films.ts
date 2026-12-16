/**
 * The films shown on the site: each directed and written in code, scene by scene, from the brand's
 * public pages. They are not the output of the tool's own flow, so no copy here may say they are.
 */
export type Film = {
  slug: string;
  brand: string;
  /** The site its material comes from. */
  page: string;
  seconds: number;
  sound: boolean;
};

/** Said wherever the films are shown: the brands are real, the films are ours. */
export const notAffiliated =
  "Made as demos from each brand's public pages. Not affiliated with or endorsed by the brands shown; their names and marks belong to them.";

export const films: Film[] = [
  {
    slug: "vercel",
    brand: "Vercel",
    page: "vercel.com",
    seconds: 40,
    sound: true,
  },
  {
    slug: "hostinger",
    brand: "Hostinger",
    page: "hostinger.com/ar",
    seconds: 40,
    sound: true,
  },
  {
    slug: "cloudflare",
    brand: "Cloudflare",
    page: "cloudflare.com",
    seconds: 40,
    sound: true,
  },
  {
    slug: "linear",
    brand: "Linear",
    page: "linear.app",
    seconds: 48,
    sound: true,
  },
  {
    slug: "elevenlabs",
    brand: "ElevenLabs",
    page: "elevenlabs.io",
    seconds: 40,
    sound: true,
  },
  {
    slug: "anthropic",
    brand: "Anthropic",
    page: "anthropic.com",
    seconds: 38,
    sound: true,
  },
  { slug: "grok", brand: "Grok Bot", page: "grok.com", seconds: 38, sound: true },
  { slug: "ramp", brand: "Ramp", page: "ramp.com", seconds: 39, sound: true },
];

export const filmSrc = (f: Film) => `/films/${f.slug}.mp4`;
/** The same film small and without sound, for where it only plays in the background. */
export const filmLoop = (f: Film) => `/films/loop/${f.slug}.mp4`;
export const filmPoster = (f: Film) => `/films/${f.slug}.webp`;
