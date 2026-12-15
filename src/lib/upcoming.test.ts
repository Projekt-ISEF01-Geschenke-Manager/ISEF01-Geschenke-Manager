import { describe, it, expect } from "vitest";
import {
  daysUntilNextOccurrence,
  effectiveDay,
  findRecentOccurrence,
  formatDaysUntil,
  nextChristmasReminderDate,
} from "./upcoming";

describe("daysUntilNextOccurrence", () => {
  it("berechnet die Tage bis zu einem Datum später in diesem Jahr", () => {
    const from = new Date(2026, 9, 26); // 26.10.2026
    expect(daysUntilNextOccurrence(14, 11, from)).toBe(19);
  });

  it("gibt 0 zurück, wenn das Datum heute ist", () => {
    const from = new Date(2026, 9, 26);
    expect(daysUntilNextOccurrence(26, 10, from)).toBe(0);
  });

  it("springt ins nächste Jahr, wenn der Tag dieses Jahr schon vorbei ist", () => {
    const from = new Date(2026, 9, 26); // 26.10.2026
    // 1. Januar lag dieses Jahr schon in der Vergangenheit.
    expect(daysUntilNextOccurrence(1, 1, from)).toBe(67);
  });

  it("rechnet über einen Jahreswechsel hinweg korrekt (Weihnachten)", () => {
    const from = new Date(2026, 9, 26); // 26.10.2026
    expect(daysUntilNextOccurrence(24, 12, from)).toBe(59);
  });
});

describe("findRecentOccurrence", () => {
  it("findet ein Datum von gestern", () => {
    const today = new Date(2026, 10, 15); // 15.11.2026
    const result = findRecentOccurrence(14, 11, today);
    expect(result).toEqual(new Date(2026, 10, 14));
  });

  it("findet ein Datum innerhalb des 3-Tage-Fensters, nicht nur gestern", () => {
    const today = new Date(2026, 10, 16); // 16.11.2026
    const result = findRecentOccurrence(14, 11, today);
    expect(result).toEqual(new Date(2026, 10, 14));
  });

  it("gibt null zurück, wenn das Datum außerhalb des Fensters liegt", () => {
    const today = new Date(2026, 10, 20); // 20.11.2026
    expect(findRecentOccurrence(14, 11, today)).toBeNull();
  });

  it("gibt null zurück für ein Datum in der Zukunft", () => {
    const today = new Date(2026, 10, 10); // 10.11.2026
    expect(findRecentOccurrence(14, 11, today)).toBeNull();
  });

  it("rechnet über einen Jahreswechsel hinweg korrekt (Weihnachten -> Neujahr)", () => {
    const today = new Date(2027, 0, 1); // 01.01.2027
    const result = findRecentOccurrence(24, 12, today, 10);
    expect(result).toEqual(new Date(2026, 11, 24));
  });
});

describe("nextChristmasReminderDate", () => {
  it("gibt den naechsten Zieltermin dieser Saison zurueck", () => {
    const from = new Date(2026, 9, 26); // 26.10.2026
    expect(nextChristmasReminderDate(from)).toEqual({ day: 1, month: 11 });
  });

  it("springt zum naechsten Zieltermin innerhalb der Saison", () => {
    const from = new Date(2026, 10, 5); // 05.11.2026, 1.11. schon vorbei
    expect(nextChristmasReminderDate(from)).toEqual({ day: 1, month: 12 });
  });

  it("gibt den heutigen Tag zurueck, wenn heute selbst ein Zieltermin ist", () => {
    const from = new Date(2026, 10, 1); // 01.11.2026
    expect(nextChristmasReminderDate(from)).toEqual({ day: 1, month: 11 });
  });

  it("springt ins naechste Jahr, wenn alle drei Termine dieser Saison vorbei sind", () => {
    const from = new Date(2026, 11, 20); // 20.12.2026, 15.12. schon vorbei
    expect(nextChristmasReminderDate(from)).toEqual({ day: 1, month: 11 });
  });
});

describe("formatDaysUntil", () => {
  it("formatiert 0 als 'heute'", () => {
    expect(formatDaysUntil(0)).toBe("heute");
  });

  it("formatiert 1 als 'morgen'", () => {
    expect(formatDaysUntil(1)).toBe("morgen");
  });

  it("formatiert mehrere Tage als 'in N Tagen'", () => {
    expect(formatDaysUntil(19)).toBe("in 19 Tagen");
  });
});

// #268: Der 29.02. ist als Geburtstag und Anlass ausdrücklich erlaubt, existiert
// aber nur in Schaltjahren. In allen anderen Jahren gilt der 28.02.
describe("effectiveDay", () => {
  it("bildet den 29.02. in Nicht-Schaltjahren auf den 28.02. ab", () => {
    expect(effectiveDay(2027, 2, 29)).toBe(28);
    expect(effectiveDay(2100, 2, 29)).toBe(28); // 2100 ist kein Schaltjahr
  });

  it("lässt den 29.02. in Schaltjahren unverändert", () => {
    expect(effectiveDay(2028, 2, 29)).toBe(29);
    expect(effectiveDay(2000, 2, 29)).toBe(29); // durch 400 teilbar
  });

  it("lässt alle anderen Tage unverändert", () => {
    expect(effectiveDay(2027, 2, 28)).toBe(28);
    expect(effectiveDay(2027, 3, 29)).toBe(29);
  });
});

describe("daysUntilNextOccurrence am 29.02.", () => {
  it("zählt in einem Nicht-Schaltjahr bis zum 28.02. statt bis zum 1. März", () => {
    expect(daysUntilNextOccurrence(29, 2, new Date(2027, 0, 1))).toBe(58); // 01.01. -> 28.02.
  });

  it("gibt 0 zurück, wenn heute der 28.02. im Nicht-Schaltjahr ist", () => {
    expect(daysUntilNextOccurrence(29, 2, new Date(2027, 1, 28))).toBe(0);
  });

  it("zählt in einem Schaltjahr bis zum 29.02.", () => {
    expect(daysUntilNextOccurrence(29, 2, new Date(2028, 0, 1))).toBe(59); // 01.01. -> 29.02.
  });

  it("springt nach dem 28.02. im Nicht-Schaltjahr zum 29.02. des nächsten Schaltjahrs", () => {
    expect(daysUntilNextOccurrence(29, 2, new Date(2027, 2, 1))).toBe(365); // 01.03.2027 -> 29.02.2028
  });
});

describe("findRecentOccurrence am 29.02.", () => {
  it("findet den 29.02. am 28.02. eines Nicht-Schaltjahrs", () => {
    const found = findRecentOccurrence(29, 2, new Date(2027, 2, 1)); // heute 01.03.2027
    expect(found).toEqual(new Date(2027, 1, 28));
  });

  it("findet innerhalb des Fensters, auch zwei Tage später", () => {
    const found = findRecentOccurrence(29, 2, new Date(2027, 2, 2));
    expect(found).toEqual(new Date(2027, 1, 28));
  });

  it("findet im Schaltjahr den echten 29.02. und nicht den 28.02.", () => {
    expect(findRecentOccurrence(29, 2, new Date(2028, 2, 1))).toEqual(new Date(2028, 1, 29));
    expect(findRecentOccurrence(29, 2, new Date(2028, 2, 2))).toEqual(new Date(2028, 1, 29));
  });

  it("findet den 28.02. weiterhin für einen 28.02.-Geburtstag", () => {
    expect(findRecentOccurrence(28, 2, new Date(2027, 2, 1))).toEqual(new Date(2027, 1, 28));
  });
});
