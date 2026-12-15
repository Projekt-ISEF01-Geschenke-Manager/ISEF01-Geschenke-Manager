import { describe, it, expect } from "vitest";
import { userAuthErrorMessage, DEFAULT_ERROR_MESSAGE } from "./user-error";

// #278: Nutzer:innen sollen nie englische Supabase-/Postgres-Texte sehen.
describe("userAuthErrorMessage", () => {
  it.each([
    ["email rate limit exceeded", /Zu viele Anfragen/],
    ["For security purposes, you can only request this after 45 seconds.", /Zu viele Anfragen/],
    ["Password should be at least 6 characters.", /Passwort/],
    ["Unable to validate email address: invalid format", /E-Mail-Adresse/],
    ["New password should be different from the old password.", /unterscheiden/],
    ["Auth session missing!", /Sitzung/],
    ["TypeError: fetch failed", /Verbindung/],
  ])("übersetzt bekannte Meldung %j", (message, expected) => {
    expect(userAuthErrorMessage(message)).toMatch(expected);
  });

  it("nutzt den Standardtext für unbekannte Meldungen, nie den englischen Rohtext", () => {
    const result = userAuthErrorMessage('new row violates row-level security policy for table "gifts"');
    expect(result).toBe(DEFAULT_ERROR_MESSAGE);
    expect(result).not.toMatch(/row-level|violates/);
  });

  it("nutzt den übergebenen Rückfalltext statt des Standardtexts", () => {
    expect(userAuthErrorMessage("db down", "Die Idee konnte nicht gespeichert werden.")).toBe(
      "Die Idee konnte nicht gespeichert werden.",
    );
  });

  it.each(["User already registered", "relation already exists"])(
    "verwendet bei %j den Standardtext statt einer Aussage über Konten",
    (message) => expect(userAuthErrorMessage(message)).toBe(DEFAULT_ERROR_MESSAGE),
  );

  it("kommt mit leeren Werten zurecht", () => {
    expect(userAuthErrorMessage(undefined)).toBe(DEFAULT_ERROR_MESSAGE);
    expect(userAuthErrorMessage(null, "Eigener Text.")).toBe("Eigener Text.");
    expect(userAuthErrorMessage("")).toBe(DEFAULT_ERROR_MESSAGE);
  });
});
