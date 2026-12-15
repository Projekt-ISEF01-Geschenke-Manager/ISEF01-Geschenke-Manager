# Eigene Anlässe mit Datum Implementation Plan

> **Status: Funktion im Code umgesetzt.** Dieser historische Plan dokumentiert den damaligen Entwurf. Die Umsetzung kann in Details abweichen; die Checkboxen sind nicht nachgepflegt und belegen keine Tests, Abnahme oder Bereitstellung. Maßgeblich ist der aktuelle Code.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nutzer:innen können eigene Anlässe (Name + wiederkehrendes Tag/Monat-Datum) anlegen und bearbeiten, direkt auf der Dashboard-Übersicht, und besorgte Geschenke dazu rutschen automatisch zu "Frühere Geschenke", sobald das Datum vorbei ist — wie bei Weihnachten/Geburtstag.

**Architecture:** `occasions` bekommt zwei neue, nullable Spalten (`recurring_day`/`recurring_month`), durchgesetzt als Pflicht nur in der App-Schicht für neue eigene Anlässe. Neue Server Actions (`createOccasion`/`updateOccasion`) folgen 1:1 dem bestehenden `people.ts`-Muster (normaler RLS-Client, kein Service-Role nötig). Zwei neue Client-Komponenten (`OccasionForm`, `OccasionListCard`) reihen sich in `DashboardOverview` ein. `convertPastGifts` bekommt einen dritten, generischen Zweig für eigene Anlässe mit gesetztem Datum.

**Tech Stack:** Next.js (App Router, Server Actions), Supabase (Postgres + RLS), Vitest + Testing Library.

**Spec:** [docs/superpowers/specs/2026-12-03-eigene-anlaesse-design.md](../specs/2026-12-03-eigene-anlaesse-design.md)

## Global Constraints

- Design-System: nur `btn`/`btn-primary`/`btn-secondary`/`surface`/`surface-dashed`/Tokens aus `globals.css`, keine rohen Farben, keine eigenen Hover-Effekte (AGENTS.md).
- PR-Titel-Konvention `Feature: …` (Changelog-Automatisierung, AGENTS.md).
- Kein Löschen eigener Anlässe in diesem Zug (Non-Goal der Spec).
- Weihnachten/Geburtstag bleiben über die neuen Actions nicht editierbar — serverseitig geprüft, nicht nur in der UI.
- Keine Jahr-Komponente am Anlass-Datum (wiederkehrend).
- `recurring_day`/`recurring_month` sind in der DB nullable; Pflicht wird ausschließlich von `createOccasion` durchgesetzt.

## Review Focus

- Jemand benennt beim Anlegen oder Bearbeiten einen eigenen Anlass (auch in anderer Groß-/Kleinschreibung, z. B. "weihnachten") wie einen der beiden System-Anlässe → klare Fehlermeldung, kein stiller Erfolg und kein Crash am `unique(user_id, name)`-Constraint.
- Jemand ruft `updateOccasion` mit der echten `occasionId` von "Weihnachten"/"Geburtstag" auf (z. B. über die Browser-Konsole, nicht über die UI) → Ablehnung, egal welche Werte mitgeschickt werden.
- Jemand legt einen eigenen Anlass mit einem Namen an, den es (case-insensitiv, getrimmt) bei dieser Person schon gibt → klare, verständliche Fehlermeldung *vor* jedem Insert, nicht die rohe Postgres-Constraint-Meldung.
- Jemand gibt beim Anlegen nur den Tag oder nur den Monat an, oder lässt beides leer, oder gibt einen für den Monat ungültigen Tag an (z. B. 31. April) → Fehlermeldung, kein Insert mit falschem/halbem Datum.
- `convertPastGifts` darf ein besorgtes Geschenk zu einem eigenen Anlass nur verschieben, wenn dessen Datum wirklich im Erfassungsfenster in der Vergangenheit liegt — ein zukünftiges Datum bleibt unangetastet, und ein eigener Anlass ganz ohne Datum (Altlast ohne UI-Pflicht) darf den Job nicht zum Absturz bringen.

---

## Task 1: Datenbank-Schema

**Files:**
- Create: `supabase/migrations/20261203120000_occasions_recurring_date.sql`
- Modify: `docs/database-schema.md`

**Interfaces:**
- Produces: Spalten `occasions.recurring_day` (smallint, nullable) und `occasions.recurring_month` (smallint, nullable). Jede spätere Task baut auf genau diesen Spaltennamen auf.

- [ ] **Step 1: Migration schreiben**

Enthält, im Stil der bestehenden Migrationen (Kommentare auf Deutsch):

```sql
alter table public.occasions
  add column recurring_day smallint check (recurring_day between 1 and 31),
  add column recurring_month smallint check (recurring_month between 1 and 12);

alter table public.occasions
  add constraint recurring_day_month_together
  check ((recurring_day is null) = (recurring_month is null));

alter table public.occasions
  add constraint recurring_day_valid_for_month
  check (
    recurring_day is null or recurring_month is null or
    recurring_day <= case recurring_month
      when 2 then 29
      when 4 then 30 when 6 then 30 when 9 then 30 when 11 then 30
      else 31
    end
  );

comment on column public.occasions.recurring_day is
  'Tag eines wiederkehrenden Datums (1-31), z. B. fuer eigene Anlaesse wie "Muttertag". NULL bei "Weihnachten"/"Geburtstag" (eigene feste Logik) und bei Altlasten ohne Datum. Zusammen mit recurring_month Pflicht, sobald ein eigener Anlass ueber die App angelegt wird.';
comment on column public.occasions.recurring_month is
  'Monat des wiederkehrenden Datums (1-12), siehe recurring_day.';
```

- [ ] **Step 2: Manuell gegen eine Supabase-Instanz verifizieren**

Migration im Supabase-Dashboard-SQL-Editor ausführen (Projekt-Konvention). Danach prüfen:
```sql
insert into occasions (user_id, name, recurring_day) values (auth.uid(), 'Test', 5); -- muss fehlschlagen (recurring_month fehlt)
insert into occasions (user_id, name, recurring_day, recurring_month) values (auth.uid(), 'Test', 31, 4); -- muss fehlschlagen (31. April gibt es nicht)
```
Erwartet: beide Inserts schlagen am jeweiligen Constraint fehl.

- [ ] **Step 3: `docs/database-schema.md` ergänzen**

In der `occasions`-Tabellenbeschreibung (Abschnitt 2) die beiden neuen Spalten ergänzen, plus einen Satz, warum sie nullable sind (Weihnachten/Geburtstag haben ihr Datum nicht hier, siehe `recurring_day`-Kommentar oben — wörtlich übernehmen).

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20261203120000_occasions_recurring_date.sql docs/database-schema.md
git commit -m "feat: wiederkehrendes Datum für Anlässe in der Datenbank"
```

---

## Task 2: Server Actions — Anlegen und Bearbeiten

**Files:**
- Create: `src/app/actions/occasions.ts`
- Test: `src/app/actions/occasions.test.ts`

**Interfaces:**
- Consumes: `createClient()` aus `src/lib/supabase/server.ts` (gleicher Client wie `people.ts`, kein Service-Role nötig).
- Produces:
  - `export const SYSTEM_OCCASION_NAMES = ["Weihnachten", "Geburtstag"] as const;`
  - `type OccasionFormState = { error?: string; success?: boolean; values?: { name: string; day: string; month: string } } | undefined`
  - `createOccasion(_prevState: OccasionFormState, formData: FormData): Promise<OccasionFormState>`
  - `updateOccasion(occasionId: string, _prevState: OccasionFormState, formData: FormData): Promise<OccasionFormState>`
  Task 4 (`OccasionForm`) bindet beide Funktionen; Task 3 (`convertPastGifts`) und Task 5 (`OccasionListCard`-Filter in Task 6) importieren `SYSTEM_OCCASION_NAMES`.

- [ ] **Step 1: Fehlschlagende Tests schreiben**

Mocking-Stil wie `src/app/actions/people.test.ts` (eigene `insertMock`/`updateMock`/`eqMock`-Spys, `createClient` gemockt, `revalidatePath` gemockt). Tests:

```ts
// createOccasion: lehnt leeren Namen ab, kein Insert
// createOccasion: lehnt Namen "Weihnachten" ab (exakt), kein Insert
// createOccasion: lehnt Namen "weihnachten" ab (andere Schreibweise), kein Insert
// createOccasion: lehnt fehlenden Tag ODER fehlenden Monat ab, kein Insert
// createOccasion: lehnt Tag 31 bei Monat 4 (April) ab, kein Insert
// createOccasion: prueft vor dem Insert per select() auf vorhandene Namen (case-insensitiv/getrimmt) und gibt bei Treffer eine eigene Fehlermeldung zurueck, OHNE insert() aufzurufen
// createOccasion: legt bei gueltigen Werten an, success: true, revalidatePath("/dashboard", "layout")
// updateOccasion: laedt den bestehenden Namen zuerst; ist er "Weihnachten"/"Geburtstag" -> Fehler, kein update()
// updateOccasion: bei einem eigenen Anlass identische Validierung wie createOccasion (leerer Name, fehlendes Datum, ungueltige Tag/Monat-Kombination)
// updateOccasion: aktualisiert bei gueltigen Werten name/recurring_day/recurring_month, success: true
```

- [ ] **Step 2: Tests laufen lassen, Fehlschlag bestätigen**

Run: `npx vitest run src/app/actions/occasions.test.ts`
Expected: FAIL (Modul `./occasions` existiert nicht)

- [ ] **Step 3: `occasions.ts` implementieren**

`formString()`-Helper wie in `people.ts` übernehmen (eigene Kopie, kein Import zwischen den Action-Dateien). Eigene `DAYS_IN_MONTH`-Konstante wie in `people.ts` (gleicher Ansatz, eigene Kopie — trivial genug, kein Shared-Util nötig).

`createOccasion`: Name trimmen, Pflicht; `SYSTEM_OCCASION_NAMES.some(n => n.toLowerCase() === name.toLowerCase())` → Fehler "Dieser Name ist reserviert."; Tag **und** Monat beide Pflicht (anders als bei Personen); Monat 1–12, Tag gültig für den Monat (`DAYS_IN_MONTH`-Check wie `parsePersonFields`). Danach: `select("name").eq("user_id", user.id)` auf `occasions`, case-insensitiv/getrimmt gegen den neuen Namen vergleichen → bei Treffer Fehler "Diesen Anlass gibt es schon.", sonst `insert({ user_id, name, recurring_day, recurring_month })`.

`updateOccasion`: zuerst `select("name").eq("id", occasionId).single()` (RLS filtert automatisch auf `user_id`); kein Treffer → Fehler "Anlass nicht gefunden."; Name ist ein System-Anlass → Fehler "Dieser Anlass kann nicht bearbeitet werden."; sonst gleiche Validierung wie `createOccasion` (inklusive Duplikat-Check gegen alle **anderen** Anlässe der Person, `neq("id", occasionId)`), dann `update({ name, recurring_day, recurring_month }).eq("id", occasionId)`.

Beide: `revalidatePath("/dashboard", "layout")` bei Erfolg, `return { success: true }`.

- [ ] **Step 4: Tests laufen lassen, Erfolg bestätigen**

Run: `npx vitest run src/app/actions/occasions.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/actions/occasions.ts src/app/actions/occasions.test.ts
git commit -m "feat: Server Actions zum Anlegen und Bearbeiten eigener Anlässe"
```

---

## Task 3: `convertPastGifts` generalisieren

**Files:**
- Modify: `src/lib/cron/convert-past-gifts.ts`
- Modify: `src/lib/cron/convert-past-gifts.test.ts`

**Interfaces:**
- Consumes: `SYSTEM_OCCASION_NAMES` aus Task 2; `findRecentOccurrence` aus `src/lib/upcoming.ts` (bereits importiert).

- [ ] **Step 1: Fehlschlagende Tests ergänzen**

```ts
// verschiebt ein besorgtes Geschenk zu einem eigenen Anlass, dessen recurring_day/month gestern lag
// laesst ein besorgtes Geschenk zu einem eigenen Anlass mit zukuenftigem recurring_day/month unangetastet
// laesst ein besorgtes Geschenk zu einem eigenen Anlass OHNE recurring_day/month unangetastet (kein Crash)
```
`gift()`-Testhelper um `occasions: { name: "Muttertag", recurring_day: ..., recurring_month: ... }` erweiterbar machen.

- [ ] **Step 2: Tests laufen lassen, Fehlschlag bestätigen**

Run: `npx vitest run src/lib/cron/convert-past-gifts.test.ts`
Expected: FAIL (neue Fälle werden noch nicht generalisiert verschoben/eigene Anlässe ohne Datum evtl. noch nicht abgefangen)

- [ ] **Step 3: Implementieren**

`GiftRow`-Typ: `occasions: { name: string; recurring_day: number | null; recurring_month: number | null } | null`. Select-Query (Zeile 36) um `recurring_day, recurring_month` in `occasions(...)` erweitern. Nach den bestehenden `if`-Zweigen für "Weihnachten"/"Geburtstag" ein `else if`:
```ts
else if (
  occasionName &&
  !SYSTEM_OCCASION_NAMES.includes(occasionName as typeof SYSTEM_OCCASION_NAMES[number]) &&
  gift.occasions?.recurring_day &&
  gift.occasions?.recurring_month
) {
  const recentDate = findRecentOccurrence(
    gift.occasions.recurring_day,
    gift.occasions.recurring_month,
    now,
  );
  if (recentDate) {
    updates.push({ id: gift.id, giftDate: toIsoDate(recentDate) });
  }
}
```
Import `SYSTEM_OCCASION_NAMES` aus `@/app/actions/occasions`.

- [ ] **Step 4: Tests laufen lassen, Erfolg bestätigen**

Run: `npx vitest run src/lib/cron/convert-past-gifts.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/cron/convert-past-gifts.ts src/lib/cron/convert-past-gifts.test.ts
git commit -m "feat: besorgte Geschenke zu eigenen Anlässen automatisch umstellen"
```

---

## Task 4: `OccasionForm`-Komponente

**Files:**
- Create: `src/components/occasion-form.tsx`
- Test: `src/components/occasion-form.test.tsx`

**Interfaces:**
- Consumes: `createOccasion`, `updateOccasion`, `type OccasionFormState` aus Task 2.
- Produces: `export type EditableOccasion = { id: string; name: string; recurringDay: number | null; recurringMonth: number | null }`; `OccasionForm({ occasion, onSuccess }: { occasion?: EditableOccasion; onSuccess?: () => void })`. Task 5 und Task 6 rendern diese Komponente (ohne `occasion` zum Anlegen, mit `occasion` zum Bearbeiten).

- [ ] **Step 1: Fehlschlagenden Test schreiben**

Test-Stil wie `person-form.test.tsx`: `createOccasion`/`updateOccasion` gemockt (`vi.mock("@/app/actions/occasions", ...)`). Prüft: ohne `occasion`-Prop ist der Button-Text "Anlass anlegen" und beim Submit wird `createOccasion` gebunden; mit `occasion`-Prop ist der Button-Text "Speichern", die Felder sind mit `occasion.name`/`recurringDay`/`recurringMonth` vorbefüllt (auch der Fall `recurringDay: null` → leeres Feld, kein Crash), und beim Submit wird `updateOccasion.bind(null, occasion.id)` benutzt; ein Fehler aus dem Action-State wird mit `anim-in` angezeigt; `onSuccess` wird bei `state.success` aufgerufen (gleiches Ref-Pattern wie `PersonForm`).

- [ ] **Step 2: Test laufen lassen, Fehlschlag bestätigen**

Run: `npx vitest run src/components/occasion-form.test.tsx`
Expected: FAIL (Komponente existiert nicht)

- [ ] **Step 3: Komponente implementieren**

1:1 Struktur von `PersonForm` (`useActionState`, `onSuccessRef`-Pattern, `form-stagger`, `anim-in`-Fehler, gleiche Input-Klassen). Felder: Name-Input (`required`), zwei `number`-Inputs Tag (`min=1 max=31`) und Monat (`min=1 max=12`), **beide `required`** (anders als bei `PersonForm`s Geburtstag). `defaultValue` bei vorbefüllten Feldern: `occasion?.recurringDay?.toString() ?? ""`.

- [ ] **Step 4: Test laufen lassen, Erfolg bestätigen**

Run: `npx vitest run src/components/occasion-form.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/occasion-form.tsx src/components/occasion-form.test.tsx
git commit -m "feat: Formular zum Anlegen und Bearbeiten eigener Anlässe"
```

---

## Task 5: `OccasionListCard`-Komponente

**Files:**
- Create: `src/components/occasion-list-card.tsx`
- Test: `src/components/occasion-list-card.test.tsx`

**Interfaces:**
- Consumes: `OccasionForm`, `type EditableOccasion` aus Task 4; `Modal` aus `src/components/modal.tsx`.
- Produces: `OccasionListCard({ occasions }: { occasions: EditableOccasion[] })`. Task 6 rendert diese Komponente mit den eigenen (bereits von Weihnachten/Geburtstag befreiten) Anlässen.

- [ ] **Step 1: Fehlschlagenden Test schreiben**

Test-Stil wie `dashboard-overview.test.tsx` (`OccasionForm` gemockt als Platzhalter mit "Erfolg simulieren"-Button). Prüft: leeres `occasions`-Array → zeigt den `surface-dashed`-Platzhalter "+ Anlass anlegen" (öffnet ein `Modal` mit `OccasionForm` ohne `occasion`-Prop); nicht-leeres Array → zeigt pro Anlass Name + `Tag.Monat` (z. B. "12. Mai"), **außer** bei `recurringDay`/`recurringMonth === null`, dann stattdessen den Text "Kein Datum, bitte ergänzen"; jede Zeile hat einen "Bearbeiten"-Button, der ein `Modal` mit `OccasionForm occasion={...}` öffnet; nach `onSuccess` aus dem Bearbeiten-Formular schließt sich das jeweilige Modal.

- [ ] **Step 2: Test laufen lassen, Fehlschlag bestätigen**

Run: `npx vitest run src/components/occasion-list-card.test.tsx`
Expected: FAIL (Komponente existiert nicht)

- [ ] **Step 3: Komponente implementieren**

`surface reveal`-Karte wie "Nächste Anlässe" (`dashboard-overview.tsx` als Vorlage für Markup/Klassen), Überschrift "Eigene Anlässe". Leer → `surface-dashed`-Button "+ Anlass anlegen" (gleiches Muster wie die leere Personen-Kachel in `person-search-list.tsx`) mit eigenem `Modal`+`dialogRef`. Nicht-leer → `<ul>` mit einer `<li>` pro Anlass (Name, Datum-Text oder Fallback-Text, "Bearbeiten"-Button); ein gemeinsamer `editDialogRef` plus ein `editingOccasion`-State (`EditableOccasion | null`) reicht für ein einziges Bearbeiten-Modal, das sich je nach Klick mit dem passenden Anlass neu befüllt.

- [ ] **Step 4: Test laufen lassen, Erfolg bestätigen**

Run: `npx vitest run src/components/occasion-list-card.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/occasion-list-card.tsx src/components/occasion-list-card.test.tsx
git commit -m "feat: Übersichtskarte für eigene Anlässe"
```

---

## Task 6: Einbindung ins Dashboard

**Files:**
- Modify: `src/components/dashboard-overview.tsx`
- Modify: `src/components/dashboard-overview.test.tsx`
- Modify: `src/app/dashboard/page.tsx`
- Modify: `src/app/dashboard/page.test.tsx`

**Interfaces:**
- Consumes: `OccasionListCard`, `OccasionForm`, `type EditableOccasion` aus Task 4/5; `createOccasion` aus Task 2; `SYSTEM_OCCASION_NAMES` aus Task 2.

- [ ] **Step 1: Fehlschlagende Tests ergänzen**

`dashboard-overview.test.tsx`: neue Prop `customOccasions: EditableOccasion[]`; Test, dass `OccasionListCard` (gemockt wie `PersonForm`/`GiftForm`) immer gerendert wird, auch wenn `upcoming` leer und `weihnachten` null ist (also wenn die bestehende "Nächste Anlässe"-Karte nicht erscheint); neuer Button "+ Anlass anlegen" in der Kopfzeile öffnet ein drittes `Modal` mit `OccasionForm` (gemockt), `onSuccess` zeigt den Toast "Anlass wurde hinzugefügt" und schließt das Modal (gleiches Muster wie `handlePersonSaved`).

`dashboard/page.test.tsx`: lädt `recurring_day, recurring_month` mit; filtert `SYSTEM_OCCASION_NAMES` aus der an `OccasionListCard`/`customOccasions`-Prop übergebenen Liste heraus, lässt sie aber weiterhin in der an `GiftForm` übergebenen `occasions`-Prop (Dropdown) enthalten.

- [ ] **Step 2: Tests laufen lassen, Fehlschlag bestätigen**

Run: `npx vitest run src/components/dashboard-overview.test.tsx src/app/dashboard/page.test.tsx`
Expected: FAIL

- [ ] **Step 3: Implementieren**

`dashboard-overview.tsx`: neue Prop `customOccasions`. Die bisherige `{showAnlaesseCard && (...)}`-Sektion und die neue `<OccasionListCard occasions={customOccasions} />` kommen gemeinsam in einen `<div className="flex flex-col gap-6 ...">`-Wrapper (übernimmt die bisherigen `flex-1 basis-[320px] ...`-Klassen vom `showAnlaesseCard`-`<section>`), der als ein Kind neben `PersonSearchList` in der bestehenden `flex flex-wrap`-Zeile steht — "Nächste Anlässe" bleibt darin bedingt, der Wrapper und `OccasionListCard` sind immer da. Neuer State `occasionDialogRef`/`openOccasionModal`/`handleOccasionSaved` (Toast "Anlass wurde hinzugefügt") analog zu Person/Idee; neuer Button "+ Anlass anlegen" (`btn btn-outline`) in der Kopfzeile; drittes `<Modal>` mit `<OccasionForm onSuccess={handleOccasionSaved} />`.

`src/app/dashboard/page.tsx`: Query (Zeile 40–43) um `recurring_day, recurring_month` erweitern. Neue Variable `customOccasions = (occasions ?? []).filter(o => !SYSTEM_OCCASION_NAMES.includes(o.name)).map(o => ({ id: o.id, name: o.name, recurringDay: o.recurring_day, recurringMonth: o.recurring_month }))`, als `customOccasions`-Prop an `DashboardOverview` übergeben. Die bestehende `occasions={occasions ?? []}`-Prop (fürs Idee-Formular-Dropdown) bleibt unverändert, inklusive Weihnachten/Geburtstag.

- [ ] **Step 4: Tests laufen lassen, Erfolg bestätigen**

Run: `npx vitest run src/components/dashboard-overview.test.tsx src/app/dashboard/page.test.tsx`
Expected: PASS

- [ ] **Step 5: Gesamten Testlauf + Lint + Build verifizieren**

Run: `npm test && npm run lint && npm run build`
Expected: alle drei grün

- [ ] **Step 6: Commit**

```bash
git add src/components/dashboard-overview.tsx src/components/dashboard-overview.test.tsx src/app/dashboard/page.tsx src/app/dashboard/page.test.tsx
git commit -m "feat: eigene Anlässe in der Dashboard-Übersicht verwalten"
```
