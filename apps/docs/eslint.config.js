import { config } from "@repo/eslint-config";

export default [
  { ignores: [".next/**", "next-env.d.ts"] },
  ...config({ tsconfigRootDir: import.meta.dirname, react: true }),
];
