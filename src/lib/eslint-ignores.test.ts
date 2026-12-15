import { describe, it, expect } from "vitest";
import { ESLint } from "eslint";

// #281: ESLint (Flat Config) liest .gitignore nicht. Werkzeugordner mit
// Kopien des Projekts (.claude/worktrees, .worktrees) und Analyse-Ausgaben
// (.ua) haben lokal zehntausende Meldungen erzeugt und "npm run lint"
// unbrauchbar gemacht. Sie müssen ausgenommen sein, src/ nicht.
describe("ESLint-Ignores", () => {
  const eslint = new ESLint();

  it.each([".claude/worktrees/x/src/a.ts", ".worktrees/y/src/b.tsx", ".ua/c.js"])(
    "lintet %s nicht",
    async (path) => {
      expect(await eslint.isPathIgnored(path)).toBe(true);
    },
  );

  it("lintet src/ weiterhin", async () => {
    expect(await eslint.isPathIgnored("src/app/page.tsx")).toBe(false);
  });
});
