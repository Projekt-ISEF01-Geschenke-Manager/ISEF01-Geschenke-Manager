import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Design-System-Regel (AGENTS.md): Farben nur über Tokens, keine rohen
// Tailwind-Farben. Der Header nutzt dafür --on-header & Co., damit alle
// Paletten und Hell/Dunkel allein über die Tokens laufen (#288).
const root = join(__dirname, "..");
const rawColor = /\b(?:text|bg|border|ring|fill|stroke)-(?:white|black)(?:\/\d+)?\b/;

describe("Header-Farben", () => {
  it.each(["components/site-header.tsx", "components/dashboard-nav.tsx"])(
    "%s nutzt keine rohen Weiß-/Schwarz-Klassen",
    (file) => {
      const lines = readFileSync(join(root, file), "utf8").split("\n");
      const hits = lines
        .map((line, index) => ({ line, number: index + 1 }))
        .filter(({ line }) => rawColor.test(line))
        .map(({ number }) => `${file}:${number}`);
      expect(hits).toEqual([]);
    },
  );

  it("die gleitende Tab-Markierung nutzt ein Token statt einer Roh-Farbe", () => {
    const css = readFileSync(join(root, "app/globals.css"), "utf8");
    const glider = css.match(/\.nav-glider\s*\{[^}]*\}/)?.[0] ?? "";
    expect(glider).not.toMatch(/rgb\(|rgba\(|#[0-9a-f]{3,8}/i);
    expect(glider).toContain("var(--on-header-glider)");
  });
});
