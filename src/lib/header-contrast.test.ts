import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Design-System (AGENTS.md): Texte mindestens 4,5:1 Kontrast, in beiden
// Modi und jeder Palette. Der Header-Text ist --on-header (weiß) auf
// --header-bg; bei Verläufen muss JEDER Farbstopp genügen (#289).
const css = readFileSync(join(__dirname, "../app/globals.css"), "utf8");

function luminance(hex: string): number {
  const channel = (offset: number) => {
    const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const onHeader = css.match(/--on-header:\s*(#[0-9a-fA-F]{6})/)?.[1] ?? "#ffffff";

const headerBackgrounds = [...css.matchAll(/--header-bg:\s*([^;]+);/g)].map((match) => ({
  line: css.slice(0, match.index).split("\n").length,
  stops: match[1].match(/#[0-9a-fA-F]{6}/g) ?? [],
}));

describe("Header-Kontrast", () => {
  it("findet die Header-Hintergründe aller Paletten (hell und dunkel)", () => {
    expect(headerBackgrounds.length).toBeGreaterThanOrEqual(12);
    expect(headerBackgrounds.every(({ stops }) => stops.length > 0)).toBe(true);
  });

  it.each(headerBackgrounds)(
    "weißer Header-Text hat auf --header-bg (Zeile $line) mindestens 4,5:1",
    ({ stops }) => {
      for (const stop of stops) {
        expect(contrast(onHeader, stop), `Farbstopp ${stop}`).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
