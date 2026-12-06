// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const loadFullListMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  requireUser: async () => ({ supabase: {} }),
}));

vi.mock("@/lib/full-list", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/full-list")>()),
  loadFullList: (...args: unknown[]) => loadFullListMock(...args),
}));

const { default: FullListPage } = await import("./page");
const { FullListLoadError } = await import("@/lib/full-list");

beforeEach(() => {
  loadFullListMock.mockReset();
});

afterEach(() => {
  cleanup();
});

describe("Gesamtliste-Seite", () => {
  it("zeigt Personen und die Buttons zum Drucken und Speichern", async () => {
    loadFullListMock.mockResolvedValue([
      {
        id: "p1",
        name: "Oma Erna",
        birthday: null,
        interests: [],
        notes: null,
        ideas: [],
        pastGifts: [],
      },
    ]);
    render(await FullListPage());

    expect(screen.getByRole("heading", { name: "Oma Erna" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Drucken/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Als HTML-Datei speichern/ })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("zeigt bei einem Ladefehler den Hinweis und keine Buttons", async () => {
    loadFullListMock.mockRejectedValue(new FullListLoadError("people"));
    render(await FullListPage());

    expect(screen.getByRole("alert").textContent).toContain(
      "Die Gesamtliste konnte gerade nicht geladen werden. Bitte lade die Seite neu.",
    );
    expect(screen.queryByRole("button", { name: /Drucken/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Als HTML-Datei speichern/ })).toBeNull();
    // keine falsche Aussage wie "Noch keine Personen angelegt."
    expect(screen.queryByText(/Noch keine Personen/)).toBeNull();
  });
});
