# Ideenvorschläge Implementation Plan

> **Status: Funktion im Code umgesetzt.** Dieser historische Plan dokumentiert den damaligen Entwurf. Die Umsetzung kann in Details abweichen; die Checkboxen sind nicht nachgepflegt und belegen keine Tests, Abnahme oder Bereitstellung. Maßgeblich ist der aktuelle Code.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Vorschläge auf der Personenseite entstehen aus Interessen, früheren Geschenken und vorhandenen Ideen und nennen ihre Quelle.

**Architecture:** `suggestGifts` in `src/lib/gift-suggestions.ts` bleibt eine reine Funktion. Ein Themenkatalog wird gegen drei Signale abgeglichen (Wortanfang), jedes Themenfeld bekommt einen gewichteten Wert, die Ideen werden reihum über die stärksten Felder verteilt. Die Personenseite übergibt die drei Signale, Karte und Übernehmen-Button (`createGift`) bleiben.

**Tech Stack:** Next.js (App Router, Server Components), TypeScript, Vitest, `@testing-library/react`.

**Spec:** `docs/superpowers/specs/2026-12-12-ideenvorschlaege-design.md`

## Global Constraints

- Texte auf Deutsch, Design-System aus `AGENTS.md` (nur Tokens, keine rohen Farben).
- Kein Netzwerk, keine Weitergabe von Personendaten, keine Migration.
- Gewichte: Interesse 3, früheres Geschenk 2, Idee 1.
- Abgleich am Wortanfang (nicht Teilstring), Umlaute vereinheitlicht (ä = ae, ö = oe, ü = ue, ß = ss).
- Höchstens 6 Vorschläge (`MAX_GIFT_SUGGESTIONS`).
- Quelltexte der Vorschläge: `Passt zu „X“` (Interesse), `Du hast „X“ geschenkt` (früheres Geschenk), `Passt zur Idee „X“` (Idee), `Allgemeine Idee` (Auffüllung).
- Nichts vorschlagen, was schon als Idee oder früheres Geschenk existiert (Titel getrimmt, ohne Groß-/Kleinschreibung).
- PR-Titel `Feature: …`, Merge-Commit (siehe `AGENTS.md`).

## Review Focus

- Interesse „Rad“ darf „Parade“ nicht treffen, „Fahrrad“ aber über das Stichwort „fahrrad“ schon.
- „Küche“ und „Kueche“ ergeben dasselbe Themenfeld.
- Frühere Geschenke ohne Beschreibung (`null`) dürfen nicht abstürzen.
- Dieselbe Idee in zwei Themenfeldern erscheint nur einmal.
- Sind alle Ideen eines Felds schon vorhanden, springt der Rest auf Nachbarfelder oder allgemeine Ideen, ohne leere Karte.
- Leere oder nur aus Leerzeichen bestehende Interessen werden ignoriert.

---

### Task 1: Vorschlagslogik mit drei Signalen

**Files:**
- Modify: `src/lib/gift-suggestions.ts`
- Modify: `src/lib/gift-suggestions.test.ts`

**Interfaces:**
- Consumes: nichts.
- Produces:
  - `type GiftSuggestion = { title: string; reason: string }`
  - `type PastGiftSignal = { title: string; description: string | null }`
  - `const MAX_GIFT_SUGGESTIONS = 6`
  - `function suggestGifts(input: { interests: string[]; pastGifts: PastGiftSignal[]; ideas: string[] }): GiftSuggestion[]`

- [ ] **Step 1: Tests schreiben** (alte Tests ersetzen), alle in `gift-suggestions.test.ts`, Namen und Kernaussagen:
  - `nennt bei einem Interesse die Quelle`: `interests: ["Lesen"]` → erster Vorschlag `{ title: "Buchgutschein", reason: "Passt zu „Lesen“" }`.
  - `nutzt frühere Geschenke als Signal`: `pastGifts: [{ title: "Kochbuch", description: null }]`, keine Interessen → enthält einen Vorschlag mit `reason: "Du hast „Kochbuch“ geschenkt"` und `Gewürzset`, aber nicht `Kochbuch`.
  - `nutzt auch die Beschreibung früherer Geschenke`: Titel „Geschenkset“, Beschreibung „mit Kaffee und Tasse“ → Vorschlag aus dem Kaffee-Feld.
  - `nutzt vorhandene Ideen als Signal`: `ideas: ["Handmühle für Kaffee"]` → Vorschlag mit `reason: "Passt zur Idee „Handmühle für Kaffee“"`.
  - `gewichtet Interesse vor Geschenk vor Idee`: je ein Signal in drei verschiedenen Feldern (Lesen als Idee, Kaffee als früheres Geschenk, Wein als Interesse) → Reihenfolge der ersten drei Vorschläge: Wein-, Kaffee-, Lese-Idee.
  - `addiert Treffer im selben Feld`: Interesse „Lesen“ (3) plus Idee „Buch über Pilze“ (1) ergibt 4 und steht damit vor dem einzelnen Interesse „Wein“ (3): der erste Vorschlag stammt aus dem Lese-Feld.
  - `trifft nur am Wortanfang`: Interesse „Parade“ löst kein Rad-Feld aus (Ergebnis nur allgemeine Ideen); Interesse „Fahrrad“ löst es aus.
  - `vereinheitlicht Umlaute`: „Kueche“ und „Küche“ ergeben dieselben Titel.
  - `lässt vorhandene Titel aus`: `ideas: ["buchgutschein"]` plus früheres Geschenk „ E-Book-Reader “ → keiner der beiden in den Vorschlägen.
  - `nennt eine Idee nur einmal`: Interessen in zwei Feldern, die dieselbe Idee enthalten, ergeben keine doppelten Titel (Set-Größe gleich Länge).
  - `füllt mit allgemeinen Ideen auf`: ohne Signale genau `MAX_GIFT_SUGGESTIONS` Einträge, `reason` beginnt mit `Allgemeine Idee`.
  - `ignoriert leere Interessen`: `interests: ["", "   "]` verhält sich wie ohne Interessen.
  - `liefert höchstens das Maximum`: viele Interessen → `length <= MAX_GIFT_SUGGESTIONS`.

- [ ] **Step 2: Tests laufen lassen, Fehlschlag prüfen**

Run: `npx vitest run src/lib/gift-suggestions.test.ts`
Expected: FAIL (neue Signatur `pastGifts`/`ideas` und Quelltexte noch nicht vorhanden).

- [ ] **Step 3: `suggestGifts` umbauen** in `src/lib/gift-suggestions.ts`
  - Katalog als `{ label: string; keywords: string[]; ideas: string[] }[]`; vorhandene Felder und Ideen übernehmen, `keywords` in normalisierter Form (klein, Umlaute als ae/oe/ue/ss) speichern und aus dem bisherigen Katalog „Rad“ zu „fahrrad“ und „radfahr“ ändern.
  - Hilfsfunktion `normalize(text)`: trimmen, klein, Umlaute/ß ersetzen. Hilfsfunktion `matches(text, keywords)`: Text in Wörter teilen (Trennung an Nicht-Buchstaben/-Ziffern), wahr, wenn ein Wort mit einem Stichwort beginnt.
  - Je Themenfeld Wert und stärkste Quelle bestimmen: Interesse 3, früheres Geschenk 2 (Titel und Beschreibung zusammen abgleichen), Idee 1; Werte aller Signale summieren, Quelle ist das stärkste Signal (bei Gleichstand das erste). Felder mit Wert 0 fallen weg, Rest absteigend sortieren, stabil.
  - Ideen reihum über die sortierten Felder verteilen, bereits vorhandene und doppelte Titel überspringen, bei `MAX_GIFT_SUGGESTIONS` stoppen. Danach mit `GENERAL_IDEAS` auffüllen (Grund `Allgemeine Idee`, bei komplett fehlenden Signalen `Allgemeine Idee – trage Interessen ein für passendere Vorschläge`).

- [ ] **Step 4: Tests laufen lassen**

Run: `npx vitest run src/lib/gift-suggestions.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/gift-suggestions.ts src/lib/gift-suggestions.test.ts
git commit -m "Feature: Ideenvorschläge nutzen Interessen, frühere Geschenke und Ideen"
```

---

### Task 2: Personenseite und Karte anbinden

**Files:**
- Modify: `src/app/dashboard/personen/[id]/page.tsx`
- Modify: `src/app/dashboard/personen/[id]/page.test.ts`
- Modify: `src/components/gift-suggestions-card.tsx` (Texte nur, falls Task 1 es nötig macht)

**Interfaces:**
- Consumes: `suggestGifts({ interests, pastGifts, ideas })` und `PastGiftSignal` aus Task 1.
- Produces: Personenseite rendert `GiftSuggestionsCard` mit Vorschlägen aus allen drei Signalen.

- [ ] **Step 1: Test ergänzen** in `page.test.ts`: Seite mit Person (Interessen `["Lesen"]`), einem früheren Geschenk „Kochbuch“ (`status: "given"`, `gift_date` gesetzt) und einer aktiven Idee „Buchgutschein“ rendern und prüfen, dass das gerenderte Element-Baum-Objekt die Vorschläge enthält (Muster der bestehenden Tests in der Datei folgen): `Buchgutschein` darf nicht vorgeschlagen werden, `Gewürzset` schon.

- [ ] **Step 2: Test laufen lassen, Fehlschlag prüfen**

Run: `npx vitest run "src/app/dashboard/personen"`
Expected: FAIL (Seite übergibt noch `existingTitles`).

- [ ] **Step 3: `page.tsx` anpassen:** `suggestGifts` mit `interests: person.interests ?? []`, `pastGifts` aus den Einträgen mit `status === "given"` (`{ title, description }`) und `ideas` aus den Titeln aller übrigen Einträge aufrufen. Die vorhandene Abfrage liefert alle benötigten Spalten schon.

- [ ] **Step 4: Alle Tests, Typen, Lint**

Run: `npx tsc --noEmit; npx eslint src; npx vitest run`
Expected: keine Fehler, alle Tests grün (ESLint nur die bekannten `<img>`-Warnungen).

- [ ] **Step 5: Commit**

```bash
git add "src/app/dashboard/personen/[id]/page.tsx" "src/app/dashboard/personen/[id]/page.test.ts" src/components/gift-suggestions-card.tsx
git commit -m "Feature: Personenseite übergibt frühere Geschenke und Ideen an die Vorschläge"
```

---

### Task 3: Doku, README und Sichtprüfung

**Files:**
- Modify: `README.md`
- Modify: `docs/database-schema.md` nur falls dort Vorschläge erwähnt werden (`grep -n "Vorschl" docs/database-schema.md`)

**Interfaces:**
- Consumes: Verhalten aus Task 1 und 2.
- Produces: README-Zeile, die die drei Signale nennt.

- [ ] **Step 1: README anpassen:** In der Zeile „Personen & Geschenkideen“ den Satz zu den Vorschlägen auf „aus Interessen, früheren Geschenken und vorhandenen Ideen“ ändern. Im Abschnitt „Für die Abgabe noch offen“ auf den KI-Ausblick [#255](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/255) verweisen (nicht Teil des Abgabeumfangs).

- [ ] **Step 2: Sichtprüfung im Browser:** Dev-Server starten (`preview_start`), eine Person mit Interessen und einem früheren Geschenk öffnen. Erwartet: Karte zeigt Vorschläge mit passenden Quellen, „+ Übernehmen“ legt die Idee an und der Vorschlag verschwindet. Ohne Interessen erscheinen allgemeine Ideen mit Hinweis.

- [ ] **Step 3: Commit**

```bash
git add README.md docs
git commit -m "Docs: README beschreibt Ideenvorschläge aus drei Signalen"
```
