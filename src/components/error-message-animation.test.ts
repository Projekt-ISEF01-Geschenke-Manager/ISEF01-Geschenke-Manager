import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Design-System-Regel (AGENTS.md): Fehlermeldungen blenden mit `anim-in` ein.
// Dieser Test sucht in allen Komponenten nach <p className="... text-danger ...">
// und stellt sicher, dass die Klasse nicht vergessen wird (#291).
const dir = __dirname;
const files = readdirSync(dir).filter(
  (name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx"),
);

const errorParagraph = /<p\s+className="([^"]*\btext-danger\b[^"]*)"/g;

describe("Fehlermeldungen in Komponenten", () => {
  it("tragen immer die Klasse anim-in", () => {
    const missing: string[] = [];
    for (const name of files) {
      const source = readFileSync(join(dir, name), "utf8");
      for (const match of source.matchAll(errorParagraph)) {
        if (!/\banim-in\b/.test(match[1])) {
          const line = source.slice(0, match.index).split("\n").length;
          missing.push(`${name}:${line}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
