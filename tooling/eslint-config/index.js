// Shared ESLint config (flat config) for all TypeScript packages.
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import prettier from "eslint-config-prettier";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

/**
 * @param {{ tsconfigRootDir: string, react?: boolean }} options
 */
export function config({ tsconfigRootDir, react = false }) {
  return defineConfig(
    { ignores: ["dist/**", "coverage/**", "src/generated/**"] },
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    {
      languageOptions: {
        globals: { ...globals.node },
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      rules: {
        // The `progress` contract forbids sources of non-determinism in components and tokens.
        "no-restricted-properties": [
          "error",
          {
            object: "Date",
            property: "now",
            message: "Forbidden: breaks deterministic rendering.",
          },
          {
            object: "Math",
            property: "random",
            message: "Forbidden: use a seed passed as a prop.",
          },
        ],
        "@typescript-eslint/consistent-type-imports": "error",
        "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      },
    },
    react ? reactHooks.configs.flat["recommended-latest"] : {},
    react ? { languageOptions: { globals: { ...globals.browser } } } : {},
    {
      files: ["**/*.js", "**/*.mjs"],
      extends: [tseslint.configs.disableTypeChecked],
    },
    prettier,
  );
}
