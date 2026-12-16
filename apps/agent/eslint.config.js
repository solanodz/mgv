import { config } from "@repo/eslint-config";

// pkg/ is the built package (scripts/pack.ts), and work/ holds what the agent made.
export default [
  { ignores: ["pkg/**", "work/**"] },
  ...config({ tsconfigRootDir: import.meta.dirname }),
];
