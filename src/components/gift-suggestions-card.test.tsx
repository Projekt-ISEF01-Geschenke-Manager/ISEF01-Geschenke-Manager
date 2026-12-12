// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/app/actions/gifts", () => ({ createGift: vi.fn() }));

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
});
