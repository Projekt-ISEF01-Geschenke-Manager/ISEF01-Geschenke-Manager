// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const peopleMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  requireUser: async () => ({
    supabase: {
      from: (table: string) => ({
        select: () => ({ order: async () => ({ data: table === "people" ? peopleMock() : [] }) }),
      }),
    },
  }),
}));
vi.mock("@/components/share-link-form", () => ({ ShareLinkForm: () => null }));
vi.mock("@/components/shared-link-item", () => ({ SharedLinkItem: () => null }));

import SharedLinksPage from "./page";

afterEach(() => {
  cleanup();
  peopleMock.mockReset();
});

describe("SharedLinksPage", () => {
  it("verweist layoutunabhängig auf den Abschnitt zum Erstellen eines Links", async () => {
    peopleMock.mockReturnValue([{ id: "p1", name: "Anna" }]);
    render(await SharedLinksPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("Wähle unter „Neuen Link erstellen“ eine oder mehrere Personen und erstelle deinen ersten Link.")).not.toBeNull();
  });

  it("weist ohne Personen zuerst auf die notwendige Person hin", async () => {
    peopleMock.mockReturnValue([]);
    render(await SharedLinksPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("Sobald du eine Person angelegt hast, kannst du hier einen Link erstellen.")).not.toBeNull();
  });
});
