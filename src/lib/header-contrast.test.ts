import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Design-System (AGENTS.md): Texte mindestens 4,5:1 Kontrast, in beiden
// Modi und jeder Palette. Der Header-Text ist --on-header (weiß) auf
// --header-bg; bei Verläufen muss JEDER Farbstopp genügen (#289).
const css = readFileSync(join(__dirname, "../app/globals.css"), "utf8");

type Rgb = number[];

function rgb(hex: string): Rgb {
  return [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
}

function composite(front: Rgb, back: Rgb, opacity: number): Rgb {
  return front.map((channel, i) => channel * opacity + back[i] * (1 - opacity));
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const onHeader = css.match(/--on-header:\s*(#[0-9a-fA-F]{6})/)?.[1];
const buttonHover = css.match(/--on-header-btn-bg:\s*rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*([\d.]+)\s*\)/);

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
        expect(onHeader).toBeDefined();
        expect(buttonHover).not.toBeNull();
        const text = rgb(onHeader!);
        const background = rgb(stop);
        const hover = composite(buttonHover!.slice(1, 4).map(Number), background, Number(buttonHover![4]));
        expect(contrast(text, background), `Farbstopp ${stop}`).toBeGreaterThanOrEqual(4.5);
        // Claim und Login-Text verwenden im Header 90 % Deckkraft.
        expect(contrast(composite(text, background, 0.9), background), `Text mit 90 % auf ${stop}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(text, hover), `Button-Hover auf ${stop}`).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
