import { describe, it, expect } from "vitest";
import { suggestGifts, MAX_GIFT_SUGGESTIONS } from "./gift-suggestions";

const none = { interests: [], pastGifts: [], ideas: [] };

describe("suggestGifts", () => {
  it("nennt bei einem Interesse die Quelle", () => {
    const result = suggestGifts({ ...none, interests: ["Lesen"] });
    expect(result[0]).toEqual({
      title: "Buchgutschein",
      reason: "Passt zu „Lesen“",
      source: "interest",
    });
  });

  it("nutzt frühere Geschenke als Signal", () => {
    const result = suggestGifts({
      ...none,
      pastGifts: [{ title: "Kochbuch", description: null }],
    });
    const titles = result.map((s) => s.title);
    expect(titles).toContain("Gewürzset");
    expect(titles).not.toContain("Kochbuch");
    expect(result.find((s) => s.title === "Gewürzset")?.reason).toBe(
      "Du hast „Kochbuch“ geschenkt",
    );
  });

  it("nutzt auch die Beschreibung früherer Geschenke", () => {
    const result = suggestGifts({
      ...none,
      pastGifts: [{ title: "Geschenkset", description: "mit Kaffee und Tasse" }],
    });
    expect(result.map((s) => s.title)).toContain("Kaffeebohnen-Probierset");
  });

  it("nutzt vorhandene Ideen als Signal", () => {
    const result = suggestGifts({ ...none, ideas: ["Handmühle für Kaffee"] });
    expect(result[0].reason).toBe("Passt zur Idee „Handmühle für Kaffee“");
  });

  it("gewichtet Interesse vor Geschenk vor Idee", () => {
    const result = suggestGifts({
      interests: ["Wein"],
      pastGifts: [{ title: "Kaffeetasse", description: null }],
      ideas: ["Lesezeichen"],
    });
    expect(result[0].reason).toContain("Wein");
    expect(result[1].reason).toContain("Kaffeetasse");
    expect(result[2].reason).toContain("Lesezeichen");
  });

  it("addiert Treffer im selben Feld", () => {
    const result = suggestGifts({
      interests: ["Lesen", "Wein"],
      pastGifts: [],
      ideas: ["Weinglas"],
    });
    // Wein (3 + 1) schlägt Lesen (3), obwohl Lesen im Katalog zuerst steht.
    expect(result[0].reason).toBe("Passt zu „Wein“");
  });

  it("trifft nur am Wortanfang", () => {
    const parade = suggestGifts({ ...none, interests: ["Parade"] });
    expect(parade.every((s) => s.reason.startsWith("Allgemeine Idee"))).toBe(true);
    const rad = suggestGifts({ ...none, interests: ["Fahrrad"] });
    expect(rad[0].reason).toBe("Passt zu „Fahrrad“");
  });

  it("vereinheitlicht Umlaute", () => {
    const a = suggestGifts({ ...none, interests: ["Küche"] }).map((s) => s.title);
    const b = suggestGifts({ ...none, interests: ["Kueche"] }).map((s) => s.title);
    expect(a).toEqual(b);
    expect(a).toContain("Gewürzset");
  });

  it("lässt vorhandene Titel aus", () => {
    const result = suggestGifts({
      interests: ["Lesen"],
      pastGifts: [{ title: " E-Book-Reader ", description: null }],
      ideas: ["buchgutschein"],
    });
    const titles = result.map((s) => s.title);
    expect(titles).not.toContain("Buchgutschein");
    expect(titles).not.toContain("E-Book-Reader");
  });

  it("nennt eine Idee nur einmal", () => {
    const result = suggestGifts({ ...none, interests: ["Lesen", "Buch", "Kochen", "Kaffee"] });
    expect(new Set(result.map((s) => s.title)).size).toBe(result.length);
  });

  it("füllt mit allgemeinen Ideen auf", () => {
    const result = suggestGifts(none);
    // #27: Top 5 Vorschläge.
    expect(MAX_GIFT_SUGGESTIONS).toBe(5);
    expect(result).toHaveLength(5);
    expect(result[0].reason.startsWith("Allgemeine Idee")).toBe(true);
  });

  it("ignoriert leere Interessen", () => {
    expect(suggestGifts({ ...none, interests: ["", "   "] })).toEqual(suggestGifts(none));
  });

  it("liefert höchstens das Maximum", () => {
    const result = suggestGifts({
      ...none,
      interests: ["Lesen", "Kochen", "Kaffee", "Wein", "Sport", "Musik", "Garten"],
    });
    expect(result.length).toBeLessThanOrEqual(MAX_GIFT_SUGGESTIONS);
  });

  it.each([
    ["Teelichter", "Teesortiment"],
    ["Strickjacke", "Malset"],
    ["Buchhaltung", "Buchgutschein"],
    ["weinen", "Weinprobe"],
  ])("trifft bei „%s“ nicht zufällig auf %s", (word, unwanted) => {
    const titles = suggestGifts({ ...none, interests: [word] }).map((s) => s.title);
    expect(titles).not.toContain(unwanted);
    const fromGift = suggestGifts({
      ...none,
      pastGifts: [{ title: word, description: null }],
    }).map((s) => s.title);
    expect(fromGift).not.toContain(unwanted);
  });

  it("erkennt Tee, Wein und Buch als eigenes Wort", () => {
    expect(suggestGifts({ ...none, interests: ["Tee"] })[0].title).toBe("Teesortiment");
    expect(suggestGifts({ ...none, interests: ["Wein"] })[0].title).toBe("Weinprobe");
    expect(suggestGifts({ ...none, interests: ["Buch"] })[0].title).toBe("Buchgutschein");
  });

  it("kennzeichnet die Art der Quelle", () => {
    const result = suggestGifts({
      interests: ["Wein"],
      pastGifts: [{ title: "Kaffeetasse", description: null }],
      ideas: ["Lesezeichen"],
    });
    expect(result.slice(0, 3).map((s) => s.source)).toEqual(["interest", "past", "idea"]);
    const tee = suggestGifts({ ...none, interests: ["Tee"] });
    expect(tee.map((s) => s.source).slice(0, 3)).toEqual(["interest", "interest", "general"]);
  });
});
