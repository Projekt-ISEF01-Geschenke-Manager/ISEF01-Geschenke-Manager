import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // ESLint liest .gitignore nicht. Werkzeugordner mit Projektkopien und
    // Analyse-Ausgaben würden sonst mitgelintet (#281: 63239 Meldungen).
    ".claude/**",
    ".worktrees/**",
    ".ua/**",
  ]),
]);

export default eslintConfig;
