// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("@/components/site-header", () => ({ SiteHeader: () => null }));
vi.mock("@/components/site-footer", () => ({ SiteFooter: () => null }));

const { default: DatenschutzPage } = await import("./page");

afterEach(cleanup);

function pageText() {
  const { container } = render(<DatenschutzPage />);
  return (container.textContent ?? "").replace(/\s+/g, " ");
}

// Die Erklärung muss beschreiben, was die App tatsächlich verarbeitet
// (Konsistenzprüfung K-14, #274). Jeder Test hängt an einer Stelle im Code.
describe("Datenschutzerklärung", () => {
  it("nennt alles, was die Freigabeseite ausspielt", () => {
    const text = pageText();
    // teilen/[token]/page.tsx: Geburtstag (Tag/Monat), Anlass, Link, Bild, Status, Name
    expect(text).toMatch(/Geburtstag \(ohne Jahr\)/);
    expect(text).toMatch(/Anlass/);
    expect(text).toMatch(/Links?, Bilder/);
    expect(text).toMatch(/wer .* besorgt/i);
  });

  it("nennt Aufgaben und Ideenvorschläge", () => {
    const text = pageText();
    // gift_tasks (Aufgabentitel) und gift-suggestions.ts (lokale Berechnung)
    expect(text).toMatch(/Aufgaben zu Geschenkideen/);
    expect(text).toMatch(/Ideenvorschl/);
    expect(text).toMatch(/ohne externen Dienst/);
    expect(text).toMatch(/keine zusätzlichen externen Vorschlags- oder KI-Dienste/);
  });

  it("sagt, dass Geburtstagsmails auch Ideentitel und Status enthalten", () => {
    expect(pageText()).toMatch(/Titel und Status der Geschenkideen/);
    expect(pageText()).toMatch(/Weihnachtsmails enthalten die Namen .* Besorgungsstatus/);
  });

  it("sagt, dass der Einladungslink die Namen der Gruppe zeigt", () => {
    expect(pageText()).toMatch(/Einladungslink.*Namen der Teilnehmenden/);
  });

  it("nennt die Einsicht des Betreibers in alle Konten", () => {
    const text = pageText();
    expect(text).toMatch(/Administrationsbereich/);
    expect(text).toMatch(/E-Mail-Adressen der Konten/);
    expect(text).toMatch(/Testkonten .* nicht angezeigt/);
  });

  it("führt IONOS in der Dienstleisterliste", () => {
    const text = pageText();
    const section = text.slice(text.indexOf("7. Dienstleister"), text.indexOf("8. Speicherdauer"));
    expect(section).toMatch(/IONOS/);
  });

  it("trägt einen aktuellen Stand statt 6. Dezember 2026", () => {
    const text = pageText();
    expect(text).not.toMatch(/Stand 6\. Dezember 2026/);
    expect(text).toMatch(/Stand 15\. Dezember 2026/);
  });
});
