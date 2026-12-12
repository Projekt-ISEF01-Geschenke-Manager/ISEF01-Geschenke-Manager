import { describe, it, expect } from "vitest";
import { suggestGifts, MAX_GIFT_SUGGESTIONS } from "./gift-suggestions";

describe("suggestGifts", () => {
  it("schlaegt Ideen passend zu Interessen vor und nennt den Grund", () => {
    const result = suggestGifts({ interests: ["Lesen"], existingTitles: [] });
    expect(result[0]).toEqual({ title: "Buchgutschein", reason: "Passt zu „Lesen“" });
  });

  it("laesst vorhandene Ideen und fruehere Geschenke aus (ohne Gross-/Kleinschreibung)", () => {
    const result = suggestGifts({
      interests: ["Lesen"],
      existingTitles: ["buchgutschein", " E-Book-Reader "],
    });
    const titles = result.map((s) => s.title);
    expect(titles).not.toContain("Buchgutschein");
    expect(titles).not.toContain("E-Book-Reader");
    expect(titles).toContain("Lesezeichen mit Gravur");
  });

  it("mischt mehrere Interessen statt eines zu bevorzugen", () => {
    const result = suggestGifts({ interests: ["Lesen", "Kaffee"], existingTitles: [] });
    expect(result.slice(0, 2).map((s) => s.title)).toEqual([
      "Buchgutschein",
      "Kaffeebohnen-Probierset",
    ]);
  });

  it("faellt ohne Interessen auf allgemeine Ideen zurueck", () => {
    const result = suggestGifts({ interests: [], existingTitles: [] });
    expect(result).toHaveLength(MAX_GIFT_SUGGESTIONS);
    expect(result[0].reason).toContain("Interessen");
  });

  it("liefert nie mehr als das Maximum und keine Duplikate", () => {
    const result = suggestGifts({ interests: ["Lesen", "Buch", "Kochen"], existingTitles: [] });
    expect(result.length).toBeLessThanOrEqual(MAX_GIFT_SUGGESTIONS);
    expect(new Set(result.map((s) => s.title)).size).toBe(result.length);
  });
});
