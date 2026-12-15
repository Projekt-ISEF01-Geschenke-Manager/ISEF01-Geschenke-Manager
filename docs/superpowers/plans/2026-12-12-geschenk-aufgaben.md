# Aufgaben pro Geschenkidee Implementation Plan

> **Status: Funktion im Code umgesetzt.** Dieser historische Plan dokumentiert den damaligen Entwurf. Die Umsetzung kann in Details abweichen; die Checkboxen sind nicht nachgepflegt und belegen keine Tests, Abnahme oder Bereitstellung. Maßgeblich ist der aktuelle Code.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Auf jeder Ideenkarte lassen sich Aufgaben hinzufügen, abhaken, wieder öffnen und löschen ([#94](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/94)).

**Architecture:** Neue Tabelle `gift_tasks` (RLS wie `gifts`), drei Server Actions in `src/app/actions/gift-tasks.ts`, eine eigene Client-Komponente `GiftTaskList`, die `GiftItem` anstelle des Platzhalters rendert. Die Personenseite lädt die Aufgaben per eingebettetem Select mit den Ideen.

**Tech Stack:** Next.js 16 (App Router, Server Actions), Supabase (Postgres + RLS), React 19 (`useActionState`, `useTransition`), Vitest + Testing Library (jsdom).

**Spec:** [docs/superpowers/specs/2026-12-12-geschenk-aufgaben-design.md](../specs/2026-12-12-geschenk-aufgaben-design.md)

## Global Constraints

- Design-System aus `AGENTS.md`: Farben nur über Tokens (`text-muted`, `border-line`, `text-danger` …), Buttons `btn btn-sm …`, Eingabefeld `rounded-lg border border-input-border bg-input-bg` mit Fokusring `focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25`, Fehlermeldungen mit `anim-in`, Löschen mit `useRemoveAnimation`, `prefers-reduced-motion` beachten. Keine rohen Tailwind-Farben, keine `dark:`-Paare.
- Alle Texte auf Deutsch. Ladetexte nach Muster "Wird hinzugefügt …" (Leerzeichen vor dem Auslassungszeichen).
- Server Actions: RLS statt manueller Besitzprüfung, `revalidatePath("/dashboard", "layout")` nach Änderungen, `formString()`-Muster aus `src/app/actions/gifts.ts` (FormData kann `null`/`File` liefern).
- Eine `"use server"`-Datei darf nur async Funktionen exportieren; Konstanten und Typen liegen in `src/lib/`.
- Aufgabentitel: getrimmt, 1 bis 200 Zeichen. Reihenfolge: `created_at` aufsteigend.
- Nicht im Umfang: Zähler, Aufgaben in Mails oder auf `/teilen/[token]`, Aufgaben bearbeiten oder umsortieren, Kopplung mit dem Besorgt-Status.
- Branch `feature/geschenk-aufgaben`, PR-Titel `Feature: …`, Merge-Commit (kein Squash). `CHANGELOG.md` nicht von Hand ändern.
- Commit-Nachrichten enden mit `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- Aufgabe nur aus Leerzeichen oder leer: wird abgelehnt, es entsteht keine Zeile (Test in Task 2).
- Titel mit 201 Zeichen wird abgelehnt, mit genau 200 angenommen (Test in Task 2).
- `formData.get("title")` ist `null` oder eine `File`: Fehlermeldung statt Absturz (Test in Task 2).
- Doppelklick auf "Hinzufügen": Button ist während des Absendens gesperrt und zeigt "Wird hinzugefügt …" (Test in Task 3).
- Aufgabe an die Idee einer anderen Person hängen: die Insert-Policy lehnt es ab, weil `gift_id` der eigenen Idee gehören muss (Migration in Task 1, SQL-Prüfung dort).

---

### Task 1: Migration und Datenbank-Doku

**Files:**
- Create: `supabase/migrations/20261212120000_gift_tasks.sql`
- Modify: `docs/database-schema.md` (Tabellenübersicht, ER-Diagramm, Abschnitt `gifts`, Zeilen zu `open_tasks` und "Abhakbare Aufgaben je Idee")

**Interfaces:**
- Produces: Tabelle `public.gift_tasks(id uuid pk, user_id uuid, gift_id uuid, title text, done boolean, created_at timestamptz)`. Die späteren Tasks lesen und schreiben genau diese Spalten.

- [ ] **Step 1: Migration schreiben.** Tabelle wie im Design-Dokument. `title` mit `check (char_length(title) between 1 and 200)`. `gift_id` verweist mit `on delete cascade` auf `gifts`, `user_id` mit `on delete cascade` auf `auth.users`. Indizes `gift_tasks_gift_id_idx`, `gift_tasks_user_id_idx`. RLS an. Policies `gift_tasks_select_own`, `_update_own`, `_delete_own` mit `auth.uid() = user_id`. `gift_tasks_insert_own` zusätzlich mit `exists (select 1 from public.gifts g where g.id = gift_id and g.user_id = auth.uid())` im `with check`, damit niemand Aufgaben an fremde Ideen hängt. Kopfkommentar im Stil der bestehenden Migrationen (Verweis auf `docs/database-schema.md`).
- [ ] **Step 2: Doku nachziehen.** In `docs/database-schema.md`: `gift_tasks` in Tabellenliste und ER-Diagramm (`gifts ||--o{ gift_tasks : "enthält"`), eigener Abschnitt `### gift_tasks` mit Spaltentabelle, Absatz "open_tasks (Freitext) wurde wieder entfernt" auf "ist `gift_tasks`, umgesetzt in #94" ändern, die Zeile "Eigene Tabelle (z. B. `gift_tasks`) noch zu entwerfen" ebenfalls. Den Zähler "1/2 erledigt" in diesem Absatz streichen (nicht im Umfang).
- [ ] **Step 3: SQL-Syntax prüfen.** Run: `npx supabase db lint` falls die CLI vorhanden ist, sonst Migration gegen eine lokale Postgres-Instanz oder per Sichtprüfung lesen. Expected: keine Syntaxfehler.
- [ ] **Step 4: Auf die gemeinsame Supabase-Datenbank anwenden.** Das verändert die Datenbank, die das ganze Team nutzt: erst nach ausdrücklichem OK der Nutzer:in, über `apply_migration` (Projekt "Geschenke-manager") oder den SQL-Editor. Danach Prüfung per `list_tables`: `gift_tasks` mit RLS aktiv, und per SQL, dass ein Insert mit fremder `gift_id` an der Policy scheitert.
- [ ] **Step 5: Commit.** `git add supabase/migrations/20261212120000_gift_tasks.sql docs/database-schema.md` und `git commit -m "Feature: Tabelle gift_tasks für Aufgaben pro Geschenkidee (#94)"`.

### Task 2: Typen und Server Actions

**Files:**
- Create: `src/lib/gift-task.ts`, `src/app/actions/gift-tasks.ts`
- Test: `src/app/actions/gift-tasks.test.ts` (Mock-Muster aus `src/app/actions/gifts.test.ts`: `vi.mock("next/cache")`, `vi.mock("@/lib/supabase/server")` mit `from(table)` und `auth.getUser`)

**Interfaces:**
- Produces in `src/lib/gift-task.ts`:
  - `export const MAX_GIFT_TASK_TITLE_LENGTH = 200;`
  - `export type GiftTask = { id: string; title: string; done: boolean };`
- Produces in `src/app/actions/gift-tasks.ts` (`"use server"`):
  - `export type GiftTaskFormState = { error?: string; success?: boolean } | undefined;`
  - `addGiftTask(giftId: string, _prevState: GiftTaskFormState, formData: FormData): Promise<GiftTaskFormState>` — liest Feld `title`, holt `user_id` über `supabase.auth.getUser()`, fügt `{ user_id, gift_id, title }` in `gift_tasks` ein.
  - `toggleGiftTask(taskId: string, done: boolean): Promise<void>` — `update({ done }).eq("id", taskId)`, wirft bei Fehler wie `setGiftStatus`.
  - `deleteGiftTask(taskId: string): Promise<{ error?: string } | undefined>` — `delete().eq("id", taskId)`.
  - Alle drei rufen bei Erfolg `revalidatePath("/dashboard", "layout")`.

- [ ] **Step 1: Failing Tests schreiben** in `gift-tasks.test.ts`:
  - `addGiftTask` – "legt die Aufgabe mit user_id, gift_id und getrimmtem Titel an" (Insert-Mock bekommt `("gift_tasks", { user_id: "user-1", gift_id: "gift-1", title: "Karte schreiben" })` bei Eingabe `"  Karte schreiben  "`, Ergebnis `{ success: true }`, `revalidatePath("/dashboard", "layout")` aufgerufen).
  - "lehnt leeren und nur aus Leerzeichen bestehenden Titel ab" (Ergebnis `error` gesetzt, Insert nicht aufgerufen).
  - "lehnt 201 Zeichen ab und nimmt genau 200 an".
  - "meldet einen Fehler statt zu crashen, wenn title null oder eine File ist".
  - "gibt die Supabase-Fehlermeldung zurück" und "meldet Fehler, wenn nicht angemeldet" (`getUser` liefert `{ data: { user: null } }`).
  - `toggleGiftTask` – ruft Update mit `{ done: true }` und `eq("id", "task-1")`, wirft bei Supabase-Fehler.
  - `deleteGiftTask` – ruft Delete mit `eq("id", "task-1")`, gibt `{ error }` bei Fehler, `undefined` bei Erfolg.
- [ ] **Step 2: Tests laufen lassen.** Run: `npx vitest run src/app/actions/gift-tasks.test.ts` — Expected: FAIL, Modul fehlt.
- [ ] **Step 3: `src/lib/gift-task.ts` und `src/app/actions/gift-tasks.ts` implementieren** mit den Signaturen oben. Fehlermeldungen: "Bitte gib eine Aufgabe ein.", "Die Aufgabe darf höchstens 200 Zeichen lang sein.", "Bitte melde dich an." Titel-Prüfung über `MAX_GIFT_TASK_TITLE_LENGTH`.
- [ ] **Step 4: Tests laufen lassen.** Run: `npx vitest run src/app/actions/gift-tasks.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit.** `git add src/lib/gift-task.ts src/app/actions/gift-tasks.ts src/app/actions/gift-tasks.test.ts` und `git commit -m "Feature: Server Actions für Aufgaben pro Geschenkidee (#94)"`.

### Task 3: Aufgabenliste auf der Ideenkarte

**Files:**
- Create: `src/components/gift-task-list.tsx`
- Modify: `src/components/gift-item.tsx` (Typ `Gift` bekommt `tasks: GiftTask[]`, Platzhalter am Ende des `<li>` wird durch `<GiftTaskList giftId={gift.id} tasks={gift.tasks} />` ersetzt), `src/app/dashboard/personen/[id]/page.tsx` (Select um `gift_tasks(id, title, done, created_at)` erweitern, Aufgaben nach `created_at` aufsteigend sortiert in `Gift.tasks` abbilden), `README.md`
- Test: `src/components/gift-task-list.test.tsx` (neu, `// @vitest-environment jsdom`, Mock-Muster aus `gift-item.test.tsx`), `src/components/gift-item.test.tsx` (Fixture `gift` um `tasks: []` ergänzen, Test "zeigt keinen Platzhalter-Text mehr"), `src/app/dashboard/personen/[id]/page.test.ts` (Mock-Daten um `gift_tasks` erweitern, Test "reicht Aufgaben sortiert an die Ideen")

**Interfaces:**
- Consumes: `GiftTask` aus `@/lib/gift-task`; `addGiftTask`, `toggleGiftTask`, `deleteGiftTask`, `GiftTaskFormState` aus `@/app/actions/gift-tasks` (Task 2).
- Produces: `GiftTaskList({ giftId, tasks }: { giftId: string; tasks: GiftTask[] })`, Client-Komponente.

- [ ] **Step 1: Failing Tests für `GiftTaskList` schreiben.** Die Actions werden wie in `gift-item.test.tsx` gemockt.
  - "zeigt nur das Eingabefeld, wenn es keine Aufgaben gibt".
  - "zeigt Aufgaben mit Kästchen, erledigte sind angehakt".
  - "Klick auf das Kästchen ruft toggleGiftTask(taskId, true) bzw. (taskId, false)".
  - "Löschen-Button hat das Label 'Aufgabe „Karte schreiben“ löschen' und ruft deleteGiftTask(taskId)".
  - "Hinzufügen sendet den Titel an addGiftTask und zeigt während des Absendens 'Wird hinzugefügt …' bei gesperrtem Button" (Mock mit unaufgelöstem Promise).
  - "zeigt die Fehlermeldung aus dem Action-State".
- [ ] **Step 2: Tests laufen lassen.** Run: `npx vitest run src/components/gift-task-list.test.tsx` — Expected: FAIL, Komponente fehlt.
- [ ] **Step 3: `GiftTaskList` implementieren** (`"use client"`). `useActionState(addGiftTask.bind(null, giftId), undefined)` für das Formular mit Feld `title`, Eingabefeld leeren nach Erfolg (Formular per `ref` zurücksetzen, Muster `share-link-form.tsx`), `maxLength={MAX_GIFT_TASK_TITLE_LENGTH}`, `aria-label="Neue Aufgabe"`. Abhaken per `useTransition` wie `toggleStatus` in `gift-item.tsx`. Löschen mit `useRemoveAnimation` je Zeile. Erledigt = `line-through text-muted`. Rahmen: gestrichelte obere Trennlinie wie der bisherige Platzhalter.
- [ ] **Step 4: Karte und Seite anbinden.** `Gift.tasks` ergänzen, Platzhalter-Absatz in `gift-item.tsx` ersetzen, Select und Mapping in `page.tsx` erweitern. Fixtures in den Tests anpassen und die zwei neuen Tests (Platzhalter weg, Aufgaben sortiert) schreiben.
- [ ] **Step 5: Alles prüfen.** Run: `npx vitest run`, `npx tsc --noEmit`, `npx eslint src` — Expected: alle Tests grün, keine Typ- und Lintfehler (bestehende Warnungen ausgenommen).
- [ ] **Step 6: Im Browser prüfen** (Dev-Server `dev`, Login nötig, `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`): Aufgabe anlegen, abhaken, wieder öffnen, löschen, Seite neu laden (Aufgaben bleiben), Idee löschen (Aufgaben verschwinden), Hell/Dunkel und eine zweite Palette, Mobilansicht.
- [ ] **Step 7: README aktualisieren.** Die Zeile "Anlass, Kaufstatus & Aufgaben" aus "Für die Abgabe noch offen" entfernen und die Funktion in die Tabelle der umgesetzten Funktionen darüber aufnehmen (Stil der übrigen Zeilen übernehmen).
- [ ] **Step 8: Commit.** `git add` der geänderten und neuen Dateien aus diesem Task, `git commit -m "Feature: Abhakbare Aufgaben auf der Ideenkarte (#94)"`. Danach Branch pushen und PR `Feature: Aufgaben pro Geschenkidee` öffnen, Body mit `Closes #94`.
