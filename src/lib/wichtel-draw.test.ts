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

  // #271: Die Meldung "nicht lösbar" muss bewiesen sein. Zufälliges Mischen
  // allein kann seltene, aber lösbare Konstellationen verfehlen.
  it("findet auch eine seltene Lösung, die Zufallsversuche verfehlen würden", () => {
    // Erlaubt sind nur a<->b und c<->d (alle anderen Paare ausgeschlossen):
    // genau eine gültige Zuordnung, Trefferchance 1/24 je Zufallsversuch.
    const ids = ["a", "b", "c", "d"];
    const exclusions: Array<[string, string]> = [
      ["a", "c"],
      ["a", "d"],
      ["b", "c"],
      ["b", "d"],
    ];
    for (let i = 0; i < 100; i++) {
      const result = drawAssignments(ids, exclusions, { maxAttempts: 1 });
      expect(result).not.toBeNull();
      const gives = new Map(result!.map((r) => [r.giverId, r.receiverId]));
      expect(gives.get("a")).toBe("b");
      expect(gives.get("b")).toBe("a");
      expect(gives.get("c")).toBe("d");
      expect(gives.get("d")).toBe("c");
    }
  });

  it("liefert auch über den Rückfall eine gültige, vollständige Zuordnung", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const exclusions: Array<[string, string]> = [
      ["a", "b"],
      ["a", "c"],
      ["a", "d"],
      ["b", "c"],
      ["d", "e"],
    ];
    const result = drawAssignments(ids, exclusions, { maxAttempts: 1 })!;
    expect(result).not.toBeNull();
    expect(result.map((r) => r.giverId).sort()).toEqual([...ids].sort());
    expect(result.map((r) => r.receiverId).sort()).toEqual([...ids].sort());
    for (const { giverId, receiverId } of result) {
      expect(giverId).not.toBe(receiverId);
      for (const [x, y] of exclusions) {
        expect(giverId === x && receiverId === y).toBe(false);
        expect(giverId === y && receiverId === x).toBe(false);
      }
    }
  });

  it("gibt bei genau 3 Personen mit einem einzigen Ausschlusspaar null zurück", () => {
    // Es gibt nur zwei Ringe (a->b->c->a und a->c->b->a); ein Paar, in beide
    // Richtungen gelesen, zerstört beide. Das ist mathematisch unlösbar.
    expect(drawAssignments(["a", "b", "c"], [["a", "b"]])).toBeNull();
    expect(drawAssignments(["a", "b", "c"], [["b", "c"]], { maxAttempts: 1 })).toBeNull();
  });

  it("gibt null zurück, wenn jemand mit allen anderen ausgeschlossen ist (n > 3)", () => {
    const ids = ["a", "b", "c", "d", "e"];
    const exclusions: Array<[string, string]> = [
      ["a", "b"],
      ["a", "c"],
      ["a", "d"],
      ["a", "e"],
    ];
    expect(drawAssignments(ids, exclusions, { maxAttempts: 1 })).toBeNull();
  });
});
