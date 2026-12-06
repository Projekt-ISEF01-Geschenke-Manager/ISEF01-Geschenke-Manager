import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildFullList,
  FULL_LIST_PAGE_SIZE,
  FullListLoadError,
  fullListDate,
  loadFullList,
  renderFullListHtml,
  type GiftRow,
  type PersonRow,
} from "./full-list";

// Kleine Helfer fuer Testdaten - nur die Felder angeben, die im Test zaehlen.
function person(overrides: Partial<PersonRow>): PersonRow {
  return {
    id: "p1",
    name: "Anna",
    birthday_day: null,
    birthday_month: null,
    birthday_year: null,
    interests: null,
    notes: null,
    ...overrides,
  };
}

function gift(overrides: Partial<GiftRow>): GiftRow {
  return {
    person_id: "p1",
    title: "Buch",
    description: null,
    link: null,
    status: "idea",
    gift_date: null,
    created_at: "2026-01-01T10:00:00Z",
    occasions: null,
    ...overrides,
  };
}

describe("buildFullList", () => {
  it("sortiert Personen alphabetisch (Gross/klein und Umlaute egal)", () => {
    const list = buildFullList(
      [
        person({ id: "1", name: "Zoe" }),
        person({ id: "2", name: "ömer" }),
        person({ id: "3", name: "Anna" }),
      ],
      [],
    );
    expect(list.map((p) => p.name)).toEqual(["Anna", "ömer", "Zoe"]);
  });

  it("trennt Ideen (idea/purchased) von frueheren Geschenken (given)", () => {
    const [anna] = buildFullList(
      [person({})],
      [
        gift({ title: "Idee", status: "idea" }),
        gift({ title: "Besorgt", status: "purchased" }),
        gift({ title: "Verschenkt", status: "given", gift_date: "2025-12-24" }),
      ],
    );
    expect(anna.ideas.map((i) => i.title)).toEqual(["Idee", "Besorgt"]);
    expect(anna.ideas.map((i) => i.status)).toEqual(["offen", "besorgt"]);
    expect(anna.pastGifts.map((g) => g.title)).toEqual(["Verschenkt"]);
  });

  it("ordnet Geschenke nur der richtigen Person zu", () => {
    const list = buildFullList(
      [person({ id: "a", name: "Anna" }), person({ id: "b", name: "Ben" })],
      [gift({ person_id: "b", title: "Fuer Ben" })],
    );
    expect(list[0].ideas).toEqual([]);
    expect(list[1].ideas.map((i) => i.title)).toEqual(["Fuer Ben"]);
  });

  it("sortiert Ideen nach created_at aufsteigend", () => {
    const [anna] = buildFullList(
      [person({})],
      [
        gift({ title: "Neu", created_at: "2026-03-01T00:00:00Z" }),
        gift({ title: "Alt", created_at: "2026-01-01T00:00:00Z" }),
      ],
    );
    expect(anna.ideas.map((i) => i.title)).toEqual(["Alt", "Neu"]);
  });

  it("sortiert fruehere Geschenke nach Datum absteigend, ohne Datum ans Ende", () => {
    const [anna] = buildFullList(
      [person({})],
      [
        gift({ title: "2023", status: "given", gift_date: "2023-12-24" }),
        gift({ title: "Ohne Datum", status: "given", gift_date: null }),
        gift({ title: "2025", status: "given", gift_date: "2025-12-24" }),
      ],
    );
    expect(anna.pastGifts.map((g) => g.title)).toEqual(["2025", "2023", "Ohne Datum"]);
    expect(anna.pastGifts[0].date).toBe("24. Dezember 2025");
  });

  it("uebernimmt nur gueltige http(s)-Links", () => {
    const [anna] = buildFullList(
      [person({})],
      [
        gift({ title: "Gut", link: "https://example.com" }),
        gift({ title: "Boese", link: "javascript:alert(1)" }),
      ],
    );
    expect(anna.ideas.map((i) => i.link)).toEqual(["https://example.com", null]);
  });

  it("formatiert Geburtstag und Anlass", () => {
    const [anna] = buildFullList(
      [person({ birthday_day: 3, birthday_month: 5, birthday_year: null })],
      [gift({ occasions: { name: "Weihnachten" } })],
    );
    expect(anna.birthday).toBe("3. Mai");
    expect(anna.ideas[0].occasion).toBe("Weihnachten");
  });
});

describe("renderFullListHtml", () => {
  it("zeigt Hinweise fuer leere Abschnitte", () => {
    const html = renderFullListHtml(buildFullList([person({})], []), {
      generatedOn: "05.12.2026",
    });
    expect(html).toContain("Keine offenen Ideen.");
    expect(html).toContain("Noch keine Geschenke festgehalten.");
  });

  it("zeigt einen Hinweis, wenn es keine Personen gibt", () => {
    const html = renderFullListHtml([], { generatedOn: "05.12.2026" });
    expect(html).toContain("Noch keine Personen angelegt.");
    expect(html).toContain("0 Personen");
  });

  it("zeigt Stand und Anzahl im Kopf", () => {
    const html = renderFullListHtml(buildFullList([person({})], []), {
      generatedOn: "05.12.2026",
    });
    expect(html).toContain("Stand: 05.12.2026 · 1 Person");
  });

  it("maskiert Werte aus der Datenbank (QA5)", () => {
    const html = renderFullListHtml(
      buildFullList(
        [person({ name: "<i>Anna</i>" })],
        [gift({ title: "<b>Test</b>" })],
      ),
      { generatedOn: "05.12.2026" },
    );
    expect(html).toContain("&lt;b&gt;Test&lt;/b&gt;");
    expect(html).not.toContain("<b>Test</b>");
    expect(html).toContain("&lt;i&gt;Anna&lt;/i&gt;");
  });

  it("enthaelt kein <script>, auch nicht bei boesartigem Titel", () => {
    const html = renderFullListHtml(
      buildFullList([person({})], [gift({ title: "<script>alert(1)</script>" })]),
      { generatedOn: "05.12.2026" },
    );
    expect(html.toLowerCase()).not.toContain("<script");
  });

  it("enthaelt ein CSP-Meta-Tag, das Skripte und externe Inhalte verbietet", () => {
    const html = renderFullListHtml([], { generatedOn: "05.12.2026" });
    expect(html).toContain(
      `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`,
    );
    // muss vor dem <style>-Block stehen, sonst greift es dort nicht
    expect(html.indexOf("Content-Security-Policy")).toBeLessThan(html.indexOf("<style>"));
  });

  it("zeigt bei frueheren Geschenken keinen Link", () => {
    const html = renderFullListHtml(
      buildFullList(
        [person({})],
        [gift({ status: "given", link: "https://example.com", gift_date: "2025-01-01" })],
      ),
      { generatedOn: "05.12.2026" },
    );
    expect(html).not.toContain("https://example.com");
  });
});

describe("fullListDate", () => {
  it("nutzt deutsche Zeit (kurz nach Mitternacht schon der neue Tag)", () => {
    // 23:30 UTC = 00:30 Uhr in Berlin (Winterzeit)
    const date = fullListDate(new Date("2026-12-04T23:30:00Z"));
    expect(date.display).toBe("05.12.2026");
    expect(date.iso).toBe("2026-12-05");
  });
});

// Nachbau von supabase.from(t).select().order().range(): liefert je Tabelle
// genau den angefragten Ausschnitt der Testzeilen (wie PostgREST) und merkt
// sich alle range- und order-Aufrufe. failOnPage: auf dieser Seite (0 = erste)
// einen Fehler melden.
type FakeTable = { rows: unknown[]; failOnPage?: number };

function fakeSupabase(tables: { people: FakeTable; gifts: FakeTable }) {
  const ranges: Record<string, [number, number][]> = { people: [], gifts: [] };
  const orders: Record<string, string[]> = { people: [], gifts: [] };
  const client = {
    from: (table: "people" | "gifts") => ({
      select: () => ({
        order: (column: string) => {
          orders[table].push(column);
          return {
            range: async (from: number, to: number) => {
              ranges[table].push([from, to]);
              const { rows, failOnPage } = tables[table];
              if (failOnPage === from / FULL_LIST_PAGE_SIZE) {
                return { data: null, error: { message: "connection refused" } };
              }
              return { data: rows.slice(from, to + 1), error: null };
            },
          };
        },
      }),
    }),
  };
  return { supabase: client as unknown as SupabaseClient, ranges, orders };
}

function manyPeople(count: number): PersonRow[] {
  return Array.from({ length: count }, (_, i) => person({ id: `p${i}`, name: `Person ${i}` }));
}

describe("loadFullList", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // console.error im Test stumm schalten, aber Aufrufe pruefbar halten
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("wirft FullListLoadError, wenn people nicht geladen werden kann", async () => {
    const { supabase } = fakeSupabase({
      people: { rows: [], failOnPage: 0 },
      gifts: { rows: [] },
    });
    await expect(loadFullList(supabase)).rejects.toBeInstanceOf(FullListLoadError);
    // protokolliert nur Tabelle + Supabase-Meldung
    expect(consoleError).toHaveBeenCalledWith(
      'Gesamtliste: Laden von "people" fehlgeschlagen:',
      "connection refused",
    );
  });

  it("wirft FullListLoadError, wenn gifts nicht geladen werden kann", async () => {
    const { supabase } = fakeSupabase({
      people: { rows: [person({})] },
      gifts: { rows: [], failOnPage: 0 },
    });
    await expect(loadFullList(supabase)).rejects.toBeInstanceOf(FullListLoadError);
  });

  it("wirft auch bei einem Fehler auf einer spaeteren Seite (nie halbe Liste)", async () => {
    const { supabase } = fakeSupabase({
      people: { rows: manyPeople(2500), failOnPage: 1 },
      gifts: { rows: [] },
    });
    await expect(loadFullList(supabase)).rejects.toBeInstanceOf(FullListLoadError);
  });

  it("laedt mehr als 1000 Zeilen vollstaendig ueber mehrere Seiten", async () => {
    const { supabase, ranges, orders } = fakeSupabase({
      people: { rows: manyPeople(2500) },
      gifts: { rows: [] },
    });
    const list = await loadFullList(supabase);
    expect(list).toHaveLength(2500);
    expect(ranges.people).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
    expect(orders.people).toEqual(["id", "id", "id"]);
  });

  it("fragt bei genau 1000 Zeilen noch eine (leere) zweite Seite ab", async () => {
    const { supabase, ranges } = fakeSupabase({
      people: { rows: manyPeople(1000) },
      gifts: { rows: [] },
    });
    const list = await loadFullList(supabase);
    expect(list).toHaveLength(1000);
    expect(ranges.people).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });

  it("laedt auch Geschenke seitenweise und ordnet sie zu", async () => {
    const gifts = Array.from({ length: 1500 }, (_, i) =>
      gift({ title: `Idee ${i}`, created_at: `2026-01-01T00:00:${String(i % 60).padStart(2, "0")}Z` }),
    );
    const { supabase, ranges } = fakeSupabase({
      people: { rows: [person({})] },
      gifts: { rows: gifts },
    });
    const [anna] = await loadFullList(supabase);
    expect(anna.ideas).toHaveLength(1500);
    expect(ranges.gifts).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });
});
