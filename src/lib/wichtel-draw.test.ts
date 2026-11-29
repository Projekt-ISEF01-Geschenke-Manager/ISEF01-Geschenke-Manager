import { describe, it, expect } from "vitest";
import { drawAssignments } from "./wichtel-draw";

describe("drawAssignments", () => {
  it("niemand bekommt sich selbst zugelost", () => {
    const ids = ["a", "b", "c", "d", "e"];
    for (let i = 0; i < 50; i++) {
      const result = drawAssignments(ids, []);
      expect(result).not.toBeNull();
      for (const { giverId, receiverId } of result!) {
        expect(giverId).not.toBe(receiverId);
      }
    }
  });

  it("jede Person kommt genau einmal als Schenker:in und einmal als Beschenkte:r vor", () => {
    const ids = ["a", "b", "c", "d"];
    const result = drawAssignments(ids, [])!;
    expect(result.map((r) => r.giverId).sort()).toEqual([...ids].sort());
    expect(result.map((r) => r.receiverId).sort()).toEqual([...ids].sort());
  });

  it("respektiert ein Ausschlusspaar", () => {
    const ids = ["a", "b", "c", "d", "e"];
    for (let i = 0; i < 50; i++) {
      const result = drawAssignments(ids, [["a", "b"]])!;
      const aGivesB = result.some((r) => r.giverId === "a" && r.receiverId === "b");
      const bGivesA = result.some((r) => r.giverId === "b" && r.receiverId === "a");
      expect(aGivesB).toBe(false);
      expect(bGivesA).toBe(false);
    }
  });

  it("gibt null zurück, wenn die Ausschlüsse keine Lösung zulassen", () => {
    // 3 Personen, alle drei möglichen Paare ausgeschlossen -> keine
    // Zuordnung ohne Selbstzuordnung und ohne Ausschlussverletzung möglich.
    const ids = ["a", "b", "c"];
    const exclusions: Array<[string, string]> = [
      ["a", "b"],
      ["b", "c"],
      ["a", "c"],
    ];
    expect(drawAssignments(ids, exclusions, { maxAttempts: 50 })).toBeNull();
  });

  it("liefert über mehrere Aufrufe nicht immer dieselbe Reihenfolge", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const results = new Set(
      Array.from({ length: 20 }, () =>
        JSON.stringify(drawAssignments(ids, [])),
      ),
    );
    expect(results.size).toBeGreaterThan(1);
  });
});
