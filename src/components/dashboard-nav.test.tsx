// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";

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
  // #290: Die Spaltenzahl der mobilen Tabbar kam fest (grid-cols-5 und
  // calc(100% / 5)) doppelt vor. Neue Tabs in TABS reichten deshalb nicht.
  it("leitet die Spaltenzahl der mobilen Tabbar aus der Tab-Anzahl ab", () => {
    pathname = "/dashboard";
    const { container } = render(<DashboardNav />);

    const grid = container.querySelector<HTMLElement>(".tabbar > div");
    expect(grid).not.toBeNull();
    const tabCount = container.querySelectorAll(".tabbar a, .tabbar [aria-disabled]").length;

    expect(tabCount).toBeGreaterThan(0);
    expect(grid!.style.getPropertyValue("--tab-count")).toBe(String(tabCount));
    expect(grid!.style.gridTemplateColumns).toBe("repeat(var(--tab-count), minmax(0, 1fr))");
    expect(grid!.className).not.toMatch(/grid-cols-\d/);
  });

  it("nutzt kurze, zentrierte Mobile-Labels mit vollständigen zugänglichen Namen", () => {
    pathname = "/dashboard/teilen";
    const { container } = render(<DashboardNav />);
    const links = Array.from(container.querySelectorAll(".tabbar a"));
    expect(links.map((link) => link.textContent)).toEqual([
      "Übersicht", "Liste", "Links", "Wichteln", "Optionen",
    ]);
    const active = container.querySelector(".tabbar a[aria-current='page']");
    expect(active?.getAttribute("aria-label")).toBe("Geteilte Links");
    for (const link of links) {
      expect(link.classList.contains("text-center")).toBe(true);
      expect(link.classList.contains("min-h-14")).toBe(true);
      expect(link.querySelector("span")?.classList.contains("wrap-anywhere")).toBe(true);
    }
  });

  it("positioniert die mobile Markierung unter dem aktiven Tab", () => {
    pathname = "/dashboard/einstellungen";
    const { container } = render(<DashboardNav />);
    const tabs = Array.from(container.querySelectorAll(".tabbar a, .tabbar [aria-disabled]"));
    const index = tabs.findIndex((tab) => tab.getAttribute("aria-current") === "page");
    expect(index).toBeGreaterThanOrEqual(0);
    expect(container.querySelector<HTMLElement>(".tabbar-glider")?.style.getPropertyValue("--tab-index")).toBe(String(index));
  });

  it("markiert keine Route mit nur ähnlich beginnendem Pfad als aktiv", () => {
    pathname = "/dashboard/wichteln-extra";
    const { container } = render(<DashboardNav />);
    expect(container.querySelector('[aria-current="page"]')).toBeNull();
    expect(container.querySelector(".tabbar-glider")).toBeNull();
  });

  it("die Breite der gleitenden Markierung hängt an --tab-count statt an einer festen Zahl", () => {
    const css = readFileSync(join(__dirname, "../app/globals.css"), "utf8");
    const glider = css.match(/\.tabbar-glider\s*\{[^}]*\}/)?.[0] ?? "";

    expect(glider).toContain("width: calc(100% / var(--tab-count))");
  });
});
