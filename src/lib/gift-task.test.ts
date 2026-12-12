import { describe, it, expect } from "vitest";
import { mapGiftTasks } from "./gift-task";

describe("mapGiftTasks", () => {
  it("sortiert nach created_at aufsteigend und reicht nur id, title und done weiter", () => {
    const result = mapGiftTasks([
      { id: "b", title: "Zweite", done: true, created_at: "2026-12-12T10:05:00Z" },
      { id: "a", title: "Erste", done: false, created_at: "2026-12-12T10:00:00Z" },
    ]);

    expect(result).toEqual([
      { id: "a", title: "Erste", done: false },
      { id: "b", title: "Zweite", done: true },
    ]);
  });

  it("liefert eine leere Liste, wenn keine Aufgaben geladen wurden", () => {
    expect(mapGiftTasks(null)).toEqual([]);
    expect(mapGiftTasks(undefined)).toEqual([]);
  });
});
