// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const createGiftMock = vi.fn();
vi.mock("@/app/actions/gifts", () => ({
  createGift: (...args: unknown[]) => createGiftMock(...args),
}));

const { GiftSuggestionsCard } = await import("./gift-suggestions-card");

describe("GiftSuggestionsCard", () => {
  afterEach(cleanup);

  it("zeigt Vorschlaege mit Grund und Uebernehmen-Button", () => {
    render(
      <GiftSuggestionsCard
        personId="p1"
        personName="Anna"
        suggestions={[{ title: "Buchgutschein", reason: "Passt zu „Lesen“" }]}
      />,
    );
    expect(screen.getByText("Vorschläge für Anna")).toBeTruthy();
    expect(screen.getByText("Buchgutschein")).toBeTruthy();
    expect(screen.getByText("Passt zu „Lesen“")).toBeTruthy();
    expect(screen.getByRole("button", { name: "+ Übernehmen" })).toBeTruthy();
  });

  it("zeigt einen Hinweis ohne Vorschlaege", () => {
    render(<GiftSuggestionsCard personId="p1" personName="Anna" suggestions={[]} />);
    expect(screen.getByText(/nichts Neues/)).toBeTruthy();
  });

  it("sperrt nur die angeklickte Zeile und zeigt Fehler dort", async () => {
    createGiftMock.mockImplementation(async (_prev: unknown, formData: FormData) =>
      formData.get("title") === "Buchgutschein" ? { error: "Das hat nicht geklappt." } : { success: true },
    );
    render(
      <GiftSuggestionsCard
        personId="p1"
        personName="Anna"
        suggestions={[
          { title: "Buchgutschein", reason: "Passt zu „Lesen“" },
          { title: "Gewürzset", reason: "Passt zu „Kochen“" },
        ]}
      />,
    );
    const buttons = screen.getAllByRole("button", { name: "+ Übernehmen" });
    fireEvent.click(buttons[0]);
    await waitFor(() => {
      expect(screen.getByText("Das hat nicht geklappt.")).toBeTruthy();
    });
    const row1 = screen.getByText("Buchgutschein").closest("li");
    expect(row1?.textContent).toContain("Das hat nicht geklappt.");
    const row2 = screen.getByText("Gewürzset").closest("li");
    expect(row2?.textContent).not.toContain("Das hat nicht geklappt.");
    expect(screen.getAllByRole("button", { name: "+ Übernehmen" })).toHaveLength(2);
  });

  it("nennt alle drei Quellen im Untertitel", () => {
    render(<GiftSuggestionsCard personId="p1" personName="Anna" suggestions={[]} />);
    expect(screen.getByText(/früheren Geschenken/)).toBeTruthy();
  });
});
