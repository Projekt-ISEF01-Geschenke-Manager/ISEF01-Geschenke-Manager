import { describe, it, expect } from "vitest";
import { userErrorMessage, DEFAULT_ERROR_MESSAGE } from "./user-error";

// #278: Nutzer:innen sollen nie englische Supabase-/Postgres-Texte sehen.
describe("userErrorMessage", () => {
  it.each([
    ["email rate limit exceeded", /Zu viele Anfragen/],
    ["For security purposes, you can only request this after 45 seconds.", /Zu viele Anfragen/],
    ["Password should be at least 6 characters.", /Passwort/],
    ["Unable to validate email address: invalid format", /E-Mail-Adresse/],
    ["New password should be different from the old password.", /unterscheiden/],
    ["User already registered", /schon ein Konto/],
    ["Auth session missing!", /Sitzung/],
    ["TypeError: fetch failed", /Verbindung/],
  ])("übersetzt bekannte Meldung %j", (message, expected) => {
    expect(userErrorMessage(message)).toMatch(expected);
  });

  it("nutzt den Standardtext für unbekannte Meldungen, nie den englischen Rohtext", () => {
    const result = userErrorMessage('new row violates row-level security policy for table "gifts"');
    expect(result).toBe(DEFAULT_ERROR_MESSAGE);
    expect(result).not.toMatch(/row-level|violates/);
  });

  it("nutzt den übergebenen Rückfalltext statt des Standardtexts", () => {
    expect(userErrorMessage("db down", "Die Idee konnte nicht gespeichert werden.")).toBe(
      "Die Idee konnte nicht gespeichert werden.",
    );
  });

  it("kommt mit leeren Werten zurecht", () => {
    expect(userErrorMessage(undefined)).toBe(DEFAULT_ERROR_MESSAGE);
    expect(userErrorMessage(null, "Eigener Text.")).toBe("Eigener Text.");
    expect(userErrorMessage("")).toBe(DEFAULT_ERROR_MESSAGE);
  });
});
