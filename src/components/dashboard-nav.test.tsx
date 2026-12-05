// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

// DashboardNav ermittelt den aktiven Tab ueber usePathname() - fuer die
// Tests wird der jeweils gewuenschte Pfad ueber diese veraenderbare
// Variable gesetzt, bevor render() aufgerufen wird (gleiches Muster wie in
// layout.test.tsx).
let pathname = "/dashboard";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
}));

const { DashboardNav } = await import("./dashboard-nav");

afterEach(() => {
  cleanup();
});

describe("DashboardNav", () => {
  it("Gesamtliste ist aktiv auf /dashboard/gesamtliste", () => {
    pathname = "/dashboard/gesamtliste";
    render(<DashboardNav />);

    // Kein "bald"-Platzhalter mehr, sondern ein echter Link (A11, #5) -
    // doppelt vorhanden (Desktop-Nav + mobile Tabbar), beide aktiv.
    const links = screen.getAllByRole("link", { name: /Gesamtliste/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute("href")).toBe("/dashboard/gesamtliste");
      expect(link.getAttribute("aria-current")).toBe("page");
    }
  });

  it("markiert 'Geteilte Links' als aktiv auf /dashboard/teilen", () => {
    pathname = "/dashboard/teilen";
    render(<DashboardNav />);

    // Label kommt doppelt vor (Desktop-Nav + mobile Tabbar) - beide Links
    // muessen aria-current="page" tragen.
    const links = screen.getAllByRole("link", { name: /Geteilte Links/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute("aria-current")).toBe("page");
    }
  });

  it("markiert den neuen Tab 'Wichteln' als aktiv auf /dashboard/wichteln", () => {
    pathname = "/dashboard/wichteln";
    render(<DashboardNav />);

    const links = screen.getAllByRole("link", { name: /Wichteln/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute("aria-current")).toBe("page");
    }
  });

  it("markiert 'Wichteln' auch auf einer Detailseite wie /dashboard/wichteln/abc-123 als aktiv", () => {
    pathname = "/dashboard/wichteln/abc-123";
    render(<DashboardNav />);

    const links = screen.getAllByRole("link", { name: /Wichteln/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute("aria-current")).toBe("page");
    }
  });

  it("markiert 'Wichteln' NICHT als aktiv auf /dashboard", () => {
    pathname = "/dashboard";
    render(<DashboardNav />);

    const links = screen.getAllByRole("link", { name: /Wichteln/i });
    for (const link of links) {
      expect(link.getAttribute("aria-current")).toBeNull();
    }
  });
});
