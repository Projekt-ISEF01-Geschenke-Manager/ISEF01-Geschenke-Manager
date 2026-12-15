# Bilder beim Konto-Löschen mitlöschen (#262) Implementation Plan

> **Status: Funktion im Code umgesetzt.** Dieser historische Plan dokumentiert den damaligen Entwurf. Die Umsetzung kann in Details abweichen; die Checkboxen sind nicht nachgepflegt und belegen keine Tests, Abnahme oder Bereitstellung. Maßgeblich ist der aktuelle Code.
>
> Die spätere Storage-Schutzmigration aus #303 wurde in Produktion eingespielt. Das bestätigt nicht die Durchführung eines Live-Löschtests.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `deleteAccount` entfernt vor `auth.admin.deleteUser` alle Dateien unter `{user_id}/` im Bucket `gift-images`.

**Architecture:** Ein kleiner Helfer `removeUserGiftImages` (Service-Client als Parameter, paginiert `list` + `remove`). `deleteAccount` ruft ihn zuerst auf und bricht bei Fehler ab, das Konto bleibt dann bestehen. Doku und Datenschutz werden angepasst.

**Tech Stack:** Next.js (Server Actions), `@supabase/supabase-js` Storage-API, vitest.

**Spec:** `docs/superpowers/specs/2026-12-13-konto-loeschung-bilder-design.md`

## Global Constraints

- Texte auf Deutsch, Fehlermeldungen aus Sicht der Nutzer:innen, Kommentare im Stil der Codebasis (ae/oe/ue-Schreibung in Code-Kommentaren).
- Bucket-Name nur über `GIFT_IMAGE_BUCKET` aus `src/lib/gift-image.ts`.
- Kein Cron-Eingriff (`delete-unconfirmed-accounts.ts` bleibt unverändert).
- PR-Titel: `Fix: Bilder werden beim Löschen eines Kontos mitgelöscht`. `CHANGELOG.md` nicht anfassen.
- Tests: `npm test` (vitest run), Lint: `npm run lint`.

## Review Focus

- Ordner mit mehr als 100 Dateien: alle Seiten werden entfernt, nicht nur die erste.
- Konto ohne Bilder: kein `remove`-Aufruf, kein Fehler.
- `list` schlägt fehl: Konto wird nicht gelöscht, Admin sieht Fehlermeldung.
- `remove` schlägt fehl: Konto wird nicht gelöscht.
- Admin löscht sich selbst: weiterhin geblockt, Storage wird nicht angefasst.

---

### Task 1: Helfer `removeUserGiftImages`

**Files:**
- Create: `src/lib/remove-user-gift-images.ts`
- Test: `src/lib/remove-user-gift-images.test.ts`

**Interfaces:**
- Produces: `removeUserGiftImages(supabase: SupabaseClient, userId: string): Promise<{ error?: string }>`

- [ ] **Step 1: Write the failing tests** in `remove-user-gift-images.test.ts` (Fake-Client mit `storage.from(bucket).list(prefix, {limit, offset})` und `.remove(paths)`):
  - `entfernt nichts und meldet keinen Fehler, wenn der Ordner leer ist`: `list` liefert `[]` → `remove` nicht aufgerufen, Ergebnis `{}`.
  - `entfernt alle Dateien mit Pfad userId/name`: `list` liefert `[{name:"a"},{name:"b"}]`, dann `[]` → `remove` einmal mit `["user-1/a","user-1/b"]`.
  - `liest alle Seiten bei mehr als 100 Dateien`: erste Seite 100 Einträge, zweite 5 → `remove` wird insgesamt für 105 Pfade aufgerufen; `list` wird mit `offset: 0` und `offset: 100` und `limit: 100` aufgerufen. Hinweis: nach dem Entfernen verschiebt sich die Liste, daher immer erneut ab `offset: 0` listen, bis `list` leer ist (Test entsprechend: `list` liefert 100, dann 5, dann `[]`, jeweils `offset: 0`).
  - `gibt einen Fehler zurück, wenn list fehlschlägt`: `{ data: null, error: { message: "x" } }` → Ergebnis `{ error: "Bilder konnten nicht gelöscht werden." }`, `remove` nicht aufgerufen.
  - `gibt einen Fehler zurück, wenn remove fehlschlägt`: gleiche Meldung.
  - Bucket-Name im Test: `from` wurde mit `"gift-images"` aufgerufen.
- [ ] **Step 2: Run** `npx vitest run src/lib/remove-user-gift-images.test.ts` → FAIL (Modul fehlt).
- [ ] **Step 3: Implement** `removeUserGiftImages` in `src/lib/remove-user-gift-images.ts`: Schleife `list(userId, { limit: 100, offset: 0 })`, bis Ergebnis leer; je Seite `remove(names.map(n => giftImagePath(userId, n)))`. Fehler beider Aufrufe auf die feste Meldung `"Bilder konnten nicht gelöscht werden."` abbilden. Endlosschleife vermeiden: bricht die Seite nach `remove` ohne Fehler nicht ab, ist das ein Bug des Fakes, kein Fall, den die App kennt; Obergrenze nicht nötig.
- [ ] **Step 4: Run** der Tests → PASS.
- [ ] **Step 5: Commit**
```bash
git add src/lib/remove-user-gift-images.ts src/lib/remove-user-gift-images.test.ts
git commit -m "Fix: Helfer zum Entfernen aller Idee-Bilder eines Kontos (#262)"
```

### Task 2: In `deleteAccount` einbauen, Doku anpassen

**Files:**
- Modify: `src/app/actions/admin.ts` (`deleteAccount`, ab Zeile ~93)
- Modify: `src/app/actions/admin.test.ts` (Block `describe("deleteAccount")`)
- Modify: `docs/auth-flow.md` (Abschnitt 6, Zeile 65)
- Modify: `src/app/datenschutz/page.tsx` (Abschnitt 8, Zeilen ~173-193)

**Interfaces:**
- Consumes: `removeUserGiftImages(supabase, userId)` aus Task 1.

- [ ] **Step 1: Write the failing tests** in `admin.test.ts`: `vi.mock("@/lib/remove-user-gift-images")` mit `removeImagesMock`; Default `mockResolvedValue({})`.
  - `entfernt zuerst die Bilder, dann das Konto`: `removeImagesMock` mit `("<client>", "user-123")` aufgerufen, Aufrufreihenfolge vor `deleteUserMock` (über `mock.invocationCallOrder`).
  - `loescht das Konto nicht, wenn das Entfernen der Bilder fehlschlaegt`: `removeImagesMock` → `{ error: "Bilder konnten nicht gelöscht werden." }` → Ergebnis `{ error: <diese Meldung> }`, `deleteUserMock` nicht aufgerufen.
  - Bestehender Selbstlösch-Test erweitert: `removeImagesMock` nicht aufgerufen.
- [ ] **Step 2: Run** `npx vitest run src/app/actions/admin.test.ts` → FAIL.
- [ ] **Step 3: Implement** in `deleteAccount`: nach Selbstlösch-Prüfung und `createServiceClient()` den Helfer aufrufen, bei `error` `return { error }`, danach `deleteUser`. Kommentar: Reihenfolge begründen (bei Fehler bleibt Konto, erneut versuchbar).
- [ ] **Step 4: Run** `npm test` und `npm run lint` → alles grün.
- [ ] **Step 5: Docs.** `auth-flow.md` Abschnitt 6: Satz ergänzen, dass die Löschung durch Admins (nicht der Cron für unbestätigte Konten, dort gibt es keine Uploads) zusätzlich die Bilder im Bucket `gift-images` entfernt, und dass Löschen direkt im Supabase-Dashboard die Bilder nicht entfernt. Datenschutz §8: Satz, dass beim Löschen deines Kontos auch hochgeladene Bilder gelöscht werden.
- [ ] **Step 6: Commit und PR**
```bash
git add src/app/actions/admin.ts src/app/actions/admin.test.ts docs/auth-flow.md src/app/datenschutz/page.tsx
git commit -m "Fix: Bilder werden beim Löschen eines Kontos mitgelöscht (#262)"
```
PR mit Titel aus den Global Constraints, Body enthält `Closes #262`.

---

## Folge-PRs (je eigener Plan, danach)

#261, #263, #265, #284, #264 jeweils als eigener Branch/PR (Docs). #265: Absender in `auth-flow.md:71` ist `erinnerung@mail.gift-wise.de` (Resend, im Supabase-Dashboard bestätigt). #265 nach #262 mergen (beide ändern `auth-flow.md`).


## Review-Ergänzung

Der oben dokumentierte ursprüngliche Plan wurde nach Review erweitert. Die maßgeblichen Änderungen stehen im Design unter „Review-Ergänzung“: UUID-/Zielkontoprüfung, Löschmarker-Migration, Storage-Policies, Nachbereinigung und zusätzliche Regressionstests. Betrieb: Migration vor Einsatz der neuen Löschaktion anwenden und die Löschung mit einem fiktiven Konto in einer Testumgebung prüfen.
