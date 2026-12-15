# Weihnachten-Status: nächster Mail-Termin im Dashboard Implementation Plan

> **Status: Funktion im Code umgesetzt.** Dieser historische Plan dokumentiert den damaligen Entwurf. Die Umsetzung kann in Details abweichen; die Checkboxen sind nicht nachgepflegt und belegen keine Tests, Abnahme oder Bereitstellung. Maßgeblich ist der aktuelle Code.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Der bestehende Weihnachten-Status-Block im Dashboard zeigt zusätzlich an, wann die nächste Weihnachts-Statusmail verschickt wird - nur wenn diese Mail tatsächlich noch kommt (bestätigte Adresse, nicht abbestellt).

**Architecture:** Die drei Versandtermine (1.11./1.12./15.12.) wandern aus `send-christmas-status.ts` in eine neue, gemeinsam nutzbare Funktion `nextChristmasReminderDate()` in `src/lib/upcoming.ts`. `dashboard/page.tsx` berechnet daraus einen fertig formatierten Text und reicht ihn als Teil des bestehenden `weihnachten`-Props an `DashboardOverview` durch, die ihn unterhalb von "Status je Person ansehen" rendert.

**Tech Stack:** Next.js (Server Component), TypeScript, Vitest + Testing Library.

**Spec:** [docs/superpowers/specs/2026-12-02-dashboard-next-christmas-reminder-design.md](../specs/2026-12-02-dashboard-next-christmas-reminder-design.md)

## Global Constraints

- Monatsname über das bestehende `monthName()` aus `src/lib/format.ts` - kein neues Datumsformat.
- Zieldaten exakt 1.11./1.12./15.12. - identisch zu `CHRISTMAS_TARGET_DATES` in `send-christmas-status.ts` (nur der Ort ändert sich, nicht die Werte).
- Zeile nur wenn `user.email_confirmed_at` gesetzt UND `user.user_metadata?.remind_christmas !== false`.
- Bestehende Tests in `send-christmas-status.test.ts` müssen nach dem Refactor unverändert grün bleiben (keine Verhaltensänderung an den drei Zieltagen/Dedup).
- Bestehende Weihnachten-Status-Sichtbarkeit (`peopleCount > 0`) bleibt unverändert.

## Review Focus

- Alle drei Zieltermine dieser Saison liegen schon in der Vergangenheit (z. B. heute ist der 20.12.) - muss auf den 1. November des Folgejahres springen, nicht auf ein vergangenes Datum oder crashen.
- Heute ist exakt einer der drei Zieltermine (z. B. 1.11.) - muss diesen Tag selbst zurückgeben (wie `daysUntilNextOccurrence`, das "heute" ebenfalls als Treffer zählt), nicht erst den übernächsten.
- `user.user_metadata` ist `undefined` (nie gesetzt) - `remind_christmas` gilt dann als aktiviert (`!== false`), Zeile muss trotzdem erscheinen, kein Crash auf `undefined?.remind_christmas`.
- E-Mail unbestätigt, aber `weihnachtenPeopleCount > 0` - Block mit Fortschrittsbalken erscheint weiterhin, nur die neue Zeile fehlt.
- `remind_christmas === false`, E-Mail aber bestätigt - Zeile fehlt trotz bestätigter Adresse (beide Bedingungen sind UND-verknüpft, nicht ODER).

---

## Task 1: `nextChristmasReminderDate()` in `upcoming.ts`

**Files:**
- Modify: `src/lib/upcoming.ts`
- Test: `src/lib/upcoming.test.ts`

**Interfaces:**
- Produces: `CHRISTMAS_REMINDER_DATES: ReadonlyArray<{ month: number; day: number }>` (1-basierter Monat, wie der Rest der Datei, z. B. `CHRISTMAS_MONTH`), `nextChristmasReminderDate(from: Date): { day: number; month: number }`. Von Task 2 (Cron-Refactor) und Task 3 (Dashboard-Seite) konsumiert.

- [ ] **Step 1: Fehlschlagende Tests schreiben**

In `src/lib/upcoming.test.ts`, neuer `describe("nextChristmasReminderDate", ...)`-Block:

```ts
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
```

- [ ] **Step 2: Tests laufen lassen, Fehlschlag bestätigen**

Run: `npm test -- src/lib/upcoming.test.ts`
Expected: FAIL (`nextChristmasReminderDate` existiert nicht)

- [ ] **Step 3: `CHRISTMAS_REMINDER_DATES` und `nextChristmasReminderDate()` implementieren**

In `src/lib/upcoming.ts`, nach den bestehenden `CHRISTMAS_MONTH`/`CHRISTMAS_DAY`-Konstanten:

```ts
export const CHRISTMAS_REMINDER_DATES: ReadonlyArray<{ month: number; day: number }> = [
  { month: 11, day: 1 },
  { month: 12, day: 1 },
  { month: 12, day: 15 },
];

export function nextChristmasReminderDate(from: Date): { day: number; month: number } {
  // ...
}
```

Gleiches Jahresumbruch-Muster wie `daysUntilNextOccurrence`: pro Eintrag aus `CHRISTMAS_REMINDER_DATES` den naechsten Kandidaten bilden (dieses Jahr, oder naechstes Jahr falls der Tag dieses Jahr schon vorbei ist), dann den fruehesten der drei Kandidaten zurueckgeben.

- [ ] **Step 4: Tests laufen lassen, Erfolg bestätigen**

Run: `npm test -- src/lib/upcoming.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/upcoming.ts src/lib/upcoming.test.ts
git commit -m "feat: nextChristmasReminderDate in upcoming.ts ergaenzt"
```

---

## Task 2: Cron-Job auf die gemeinsame Konstante umstellen

**Files:**
- Modify: `src/lib/cron/send-christmas-status.ts`

**Interfaces:**
- Consumes: `CHRISTMAS_REMINDER_DATES` aus Task 1 (`src/lib/upcoming.ts`).

- [ ] **Step 1: Lokale `CHRISTMAS_TARGET_DATES`-Konstante entfernen, `CHRISTMAS_REMINDER_DATES` importieren**

`import { CHRISTMAS_REMINDER_DATES } from "@/lib/upcoming";` ergänzen, die lokale `const CHRISTMAS_TARGET_DATES = [...]` entfernen.

- [ ] **Step 2: `isTargetDate()` an 1-basierten Monat anpassen**

`CHRISTMAS_REMINDER_DATES` nutzt 1-basierte Monate (`d.month`), `now.getMonth()` ist 0-basiert - Vergleich zu `now.getMonth() + 1 === d.month && now.getDate() === d.day` anpassen (Werte 1.11./1.12./15.12. bleiben unverändert, nur die Vergleichsbasis).

- [ ] **Step 3: Bestehende Tests laufen lassen, unverändert grün**

Run: `npm test -- src/lib/cron/send-christmas-status.test.ts`
Expected: PASS, alle Tests wie zuvor (insbesondere die drei `it.each`-Zieltage und der "tut nichts an anderen Tagen"-Test) - keine Testdatei-Änderung nötig.

- [ ] **Step 4: Vollen Testlauf + Build prüfen**

Run: `npm test && npm run build`
Expected: alle Tests grün, Build ohne Typfehler.

- [ ] **Step 5: Commit**

```bash
git add src/lib/cron/send-christmas-status.ts
git commit -m "refactor: Weihnachts-Zieldaten aus upcoming.ts statt eigener Konstante"
```

---

## Task 3: Nächster Mail-Termin im Dashboard anzeigen

**Files:**
- Modify: `src/app/dashboard/page.tsx`
- Modify: `src/components/dashboard-overview.tsx`
- Test: `src/app/dashboard/page.test.tsx`

**Interfaces:**
- Consumes: `nextChristmasReminderDate()` (Task 1), `monthName()` (`src/lib/format.ts`, bereits vorhanden).
- Produces: `WeihnachtenStatus.nextReminderText: string | null` (neues Feld am bestehenden Typ in `dashboard-overview.tsx`).

- [ ] **Step 1: Fehlschlagende Tests schreiben**

In `src/app/dashboard/page.test.tsx`: `user_metadata` im `requireUser`-Mock ergänzen (neue mutbare Variable `let userMetadata: Record<string, unknown> | undefined`, in `beforeEach` auf `undefined` zurückgesetzt - bewusst nicht `{}`, damit der Default-Fall "Feld wurde nie gesetzt" mitgetestet wird -, in `requireUser()`-Mock als `user.user_metadata` zurückgeben). Neue Tests im bestehenden `describe("DashboardPage", ...)`-Block (nutzen denselben Weihnachten-Ideen-Mock wie "zeigt den Weihnachtsstatus nur, wenn..." und den fixen Systemzeitpunkt 26.10.2026 aus `beforeEach`):

```ts
it("zeigt den naechsten Mail-Termin, wenn E-Mail bestaetigt ist und user_metadata fehlt", async () => {
  // gleiche people/occasions/gifts-Mocks wie "zeigt den Weihnachtsstatus nur, wenn..."
  // emailConfirmedAt bleibt der Default (bestaetigt), userMetadata bleibt undefined
  const element = await DashboardPage();
  render(element);
  expect(screen.getByText("Nächste Erinnerung per E-Mail: 1. November, 8:00 Uhr")).not.toBeNull();
});

it("blendet den naechsten Mail-Termin aus, wenn die E-Mail nicht bestaetigt ist", async () => {
  emailConfirmedAt = null;
  // gleiche Weihnachten-Mocks
  const element = await DashboardPage();
  render(element);
  expect(screen.queryByText(/Nächste Erinnerung per E-Mail/)).toBeNull();
});

it("blendet den naechsten Mail-Termin aus, wenn remind_christmas=false gesetzt ist", async () => {
  userMetadata = { remind_christmas: false };
  // gleiche Weihnachten-Mocks, E-Mail bestaetigt
  const element = await DashboardPage();
  render(element);
  expect(screen.queryByText(/Nächste Erinnerung per E-Mail/)).toBeNull();
});
```

- [ ] **Step 2: Tests laufen lassen, Fehlschlag bestätigen**

Run: `npm test -- src/app/dashboard/page.test.tsx`
Expected: FAIL (Text existiert noch nicht)

- [ ] **Step 3: `dashboard/page.tsx` ergänzen**

Nach der bestehenden `weihnachtenPurchasedCount`-Berechnung: `nextChristmasReminderDate(today)` aufrufen, `showNextReminder = !!user.email_confirmed_at && user.user_metadata?.remind_christmas !== false` bilden, daraus `nextReminderText: string | null` bauen (`` `Nächste Erinnerung per E-Mail: ${day}. ${monthName(month)}, 8:00 Uhr` `` wenn `showNextReminder`, sonst `null`) und als zusätzliches Feld in das bestehende `weihnachten`-Objekt einfügen (nur wenn `weihnachtenPeopleCount > 0`, wie schon vorhanden). `nextChristmasReminderDate`/`monthName` importieren.

- [ ] **Step 4: `WeihnachtenStatus`-Typ und Rendering in `dashboard-overview.tsx` ergänzen**

`nextReminderText: string | null` zum `WeihnachtenStatus`-Typ hinzufügen. Direkt nach dem bestehenden `<a href="#personen">Status je Person ansehen</a>`-Link, innerhalb desselben `<div className="flex flex-col gap-2">`, bei vorhandenem Text eine Zeile rendern (Token-Konvention aus `AGENTS.md` - `text-sm text-muted`, konsistent zu anderen Hinweiszeilen in dieser Datei).

- [ ] **Step 5: Tests laufen lassen, Erfolg bestätigen**

Run: `npm test -- src/app/dashboard/page.test.tsx`
Expected: PASS

- [ ] **Step 6: Vollen Testlauf + Build prüfen**

Run: `npm test && npm run build`
Expected: alle Tests grün, Build ohne Typfehler.

- [ ] **Step 7: Commit**

```bash
git add src/app/dashboard/page.tsx src/app/dashboard/page.test.tsx src/components/dashboard-overview.tsx
git commit -m "feat: naechster Weihnachts-Erinnerungstermin im Dashboard"
```

---

## Nacharbeiten (nicht Teil dieses Plans)

- PR-Titel im Format `Feature: …` (siehe `AGENTS.md`), da neue, sichtbare UI-Funktionalität.
