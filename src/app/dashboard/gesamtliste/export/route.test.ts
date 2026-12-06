import { describe, it, expect, vi, beforeEach } from "vitest";

const loadFullListMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  requireUser: async () => ({ supabase: {} }),
}));

// Nur loadFullList ersetzen, Rest (FullListLoadError, renderFullListHtml,
// fullListDate) bleibt echt.
vi.mock("@/lib/full-list", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/full-list")>()),
  loadFullList: (...args: unknown[]) => loadFullListMock(...args),
}));

const { GET } = await import("./route");
const { FullListLoadError } = await import("@/lib/full-list");

beforeEach(() => {
  loadFullListMock.mockReset();
});

describe("GET /dashboard/gesamtliste/export", () => {
  it("liefert die Liste als HTML-Datei zum Herunterladen", async () => {
    loadFullListMock.mockResolvedValue([]);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("Content-Disposition")).toMatch(
      /^attachment; filename="giftwise-gesamtliste-\d{4}-\d{2}-\d{2}\.html"$/,
    );
  });

  it("liefert bei einem Ladefehler Status 500 als Text, ohne Download", async () => {
    loadFullListMock.mockRejectedValue(new FullListLoadError("gifts"));
    const response = await GET();
    expect(response.status).toBe(500);
    expect(response.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Disposition")).toBeNull();
    expect(await response.text()).toContain("konnte gerade nicht geladen werden");
  });

  it("reicht unerwartete Fehler weiter statt sie zu verschlucken", async () => {
    loadFullListMock.mockRejectedValue(new Error("etwas anderes"));
    await expect(GET()).rejects.toThrow("etwas anderes");
  });
});
