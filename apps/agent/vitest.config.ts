import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // Seals are made with a key of the tests' own, never the person's.
    env: { CUTSIDE_SEAL_KEY: `${process.env.TMPDIR ?? "/tmp"}/good-taste-test-seal.key` },
  },
});
