# Eigene Anlässe mit Datum

Umsetzt: [#93](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/93)
(Eigene Anlässe anlegen, A3 Teil 2) und
[#199](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/199)
(Eigene Anlässe mit Pflicht-Datum anlegen können) zusammen — beide
beschreiben dieselbe Funktion, #199 ist die konkretere, bereits
durchdachte Version und bildet die Grundlage dieses Docs.

## Intent

`occasions` ist aktuell nur `id, user_id, name`. Bei Registrierung
werden automatisch "Weihnachten" und "Geburtstag" angelegt; weitere
Zeilen lassen sich zwar in der Datenbank anlegen, aber es gibt
**nirgends in der App eine UI dafür** — nicht mal eine Liste. Dazu
kommt: Der tägliche Cron-Job `convertPastGifts` (#21/#26) verschiebt
besorgte Geschenke automatisch zu "Frühere Geschenke", sobald der
Anlass vorbei ist — das funktioniert bisher nur für Weihnachten
(festes Datum) und Geburtstag (`people.birthday_day/month`), weil nur
die ein bekanntes Datum haben. Eigene Anlässe sollen dieselbe
Automatik bekommen, brauchen dafür aber selbst ein Datum.

## Goals

- Nutzer:in kann einen eigenen Anlass anlegen: Name + wiederkehrendes
  Datum (Tag + Monat, kein Jahr — wiederholt sich jährlich wie
  Muttertag, Jahrestag o. ä.).
- Nutzer:in kann einen eigenen Anlass bearbeiten (Name und/oder
  Datum ändern).
- Eigene Anlässe sind bei Idee/Geschenk im bestehenden
  Anlass-Dropdown auswählbar — ergibt sich automatisch, sobald sie in
  der Tabelle stehen, keine Änderung an den bestehenden Formularen
  nötig.
- Besorgte Geschenke zu eigenen Anlässen rutschen automatisch zu
  "Frühere Geschenke", sobald das Datum dieses Jahr vorbei ist, exakt
  wie bei Weihnachten/Geburtstag.
- Verwaltung (Liste + Anlegen + Bearbeiten) lebt auf der
  Dashboard-Übersicht (`/dashboard`), keine eigene Seite: eine neue,
  immer sichtbare Karte "Eigene Anlässe" direkt unterhalb der
  bestehenden "Nächste Anlässe"-Karte, gleiche linke Spalte
  (`basis-[320px]`). "Immer sichtbar" ist hier bewusst der
  Unterschied zur "Nächste Anlässe"-Karte, die nur erscheint, wenn
  etwas ansteht — die neue Karte muss auch für jemanden ganz am
  Anfang ohne anstehende Termine da sein, sonst findet die Funktion
  niemand. Ein neuer Button "+ Anlass anlegen" kommt in die
  Kopfzeile, neben "+ Person anlegen"/"+ Idee erfassen".

Text-Skizze der linken Spalte (zwei Karten übereinander):

```
┌ Nächste Anlässe ───────────┐   (wie bisher, nur wenn
│ 19. Dez  Oma Erna  2 Ideen  │    etwas ansteht)
│ 24. Dez  Weihnachten ...    │
│ Weihnachten 2026 [=====]   │
└─────────────────────────────┘
┌ Eigene Anlässe ─────────────┐   (immer da)
│ Muttertag · 12. Mai [Bearb.]│
│ Jahrestag · 3. Sep  [Bearb.]│
│ (leer: gestrichelter        │
│  Platzhalter "+ Anlass      │
│  anlegen", wie bei Personen)│
└─────────────────────────────┘
```

## Non-Goals (bewusst nicht in diesem Zug)

- Kein Löschen eigener Anlässe — Team-Entscheidung aus dem Gespräch
  dazu. Eigener, späterer Issue, falls gewünscht.
- Keine Jahr-Komponente am Anlass-Datum (wiederkehrend, wie
  `people.birthday_day/month`).
- Weihnachten/Geburtstag bleiben über diese neue UI nicht editierbar
  — sie behalten ihre eigene, feste Logik (Dec 25 fest /
  `people.birthday_day/month`).
- Keine Änderung an den bestehenden Occasion-Dropdowns in
  `gift-form.tsx`/`quick-add-gift-form.tsx` — die laden schon alle
  Zeilen aus `occasions` und funktionieren unverändert.

## Anti-Goals

- Niemand darf "Weihnachten" oder "Geburtstag" über die neuen Server
  Actions umbenennen oder deren Datum setzen können, auch nicht über
  einen manipulierten Request — serverseitige Prüfung, kein reines
  UI-Versprechen.
- Zwei Anlässe mit demselben Namen pro Account bleiben unmöglich
  (bereits durch den bestehenden `unique (user_id, name)`-Constraint
  erzwungen, nichts Neues nötig).

## Constraints

- Design-System: `btn`/`surface`/`Modal`-Muster wie bei Personen
  (AGENTS.md) — kein neuer Komponentenstil.
- PR-Titel-Konvention `Feature: …` (Changelog-Automatisierung,
  AGENTS.md).
- Folgt den bestehenden Code-Mustern 1:1 statt etwas Neues zu
  erfinden: `useActionState` + `formString()`-Helper +
  `revalidatePath("/dashboard", "layout")` wie in
  `src/app/actions/people.ts`; DB-Check-Constraints für
  Tag/Monat-Gültigkeit wie in
  `supabase/migrations/20261029210000_people_birthday_interests_sharing.sql`
  (Zeilen 12–45: Range-Check, "beide gesetzt oder beide null",
  Tag-passt-zum-Monat).

## Approaches

Es gibt hier keine echte Abwägung zwischen mehreren Architekturen —
das Projekt hat für "Nutzer:in verwaltet eigene Daten mit Formular +
Liste" bereits ein durchgängiges, etabliertes Muster (Personen:
`people.ts` + `PersonForm` + `PersonSearchList` + Modal). Anlässe sind
normale RLS-geschützte Owner-Daten (kein anonymer Zugriff wie bei
`shared_links` oder dem Wichteln-Entwurf), brauchen also **keinen**
Service-Role-Client — der normale `createClient()`/RLS-Pfad reicht,
wie bei `people.ts`. Dieser Entwurf setzt also konsequent das
bestehende Muster fort, statt eine Alternative zu entwerfen.

## Entschieden (Details)

### Datenmodell

Migration (`supabase/migrations/<timestamp>_occasions_recurring_date.sql`):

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
  'Tag eines wiederkehrenden Datums (1-31), z.B. fuer eigene Anlaesse wie "Muttertag". NULL bei "Weihnachten"/"Geburtstag" (eigene feste Logik) und bei Anlaessen ohne Datum. Zusammen mit recurring_month Pflicht, sobald ein eigener Anlass ueber die App angelegt wird.';
comment on column public.occasions.recurring_month is
  'Monat des wiederkehrenden Datums (1-12), siehe recurring_day.';
```

Nullable in der Datenbank (damit die beiden Sonderfälle
Weihnachten/Geburtstag ohne Datum weiter bestehen können), aber von
der neuen `createOccasion`-Action als Pflicht durchgesetzt (siehe
unten) — exakt die gleiche Aufteilung "DB erlaubt mehr, App erzwingt
das Geschäftsregel-Pflichtfeld" wie bei `people.birthday_day/month`
vs. `interests`.

`docs/database-schema.md` bekommt die beiden neuen Spalten in der
`occasions`-Tabelle ergänzt (Tabelle + Mermaid-Fragment), inklusive
eines Satzes, warum sie nullable sind.

### System-Anlässe erkennen

Keine neue Spalte (z. B. `is_system`) — das Projekt unterscheidet
Weihnachten/Geburtstag schon heute nur über den Namen (siehe
`convert-past-gifts.ts`, Zeilen 47/52). Diese Arbeit führt das fort:
eine kleine, exportierte Konstante

```ts
// src/lib/occasions.ts (neu, oder am Kopf von src/app/actions/occasions.ts)
export const SYSTEM_OCCASION_NAMES = ["Weihnachten", "Geburtstag"] as const;
```

wird von `createOccasion`/`updateOccasion` (Namenskollision
ablehnen) und von `convertPastGifts` (dritter, generischer Zweig)
genutzt, damit beide Stellen exakt dieselbe Liste verwenden.

### Server Actions (`src/app/actions/occasions.ts`, neu)

Folgt 1:1 dem Muster aus `people.ts` (`formString()`-Helper,
`useActionState`-kompatible Signatur, `revalidatePath("/dashboard",
"layout")`):

- `type OccasionFormState = { error?: string; success?: boolean; values?: { name: string; day: string; month: string } } | undefined`
- `createOccasion(_prevState, formData)`: Name Pflicht und getrimmt;
  Name darf nicht (case-insensitive) einem Eintrag aus
  `SYSTEM_OCCASION_NAMES` entsprechen (Fehler: "Dieser Name ist
  reserviert."); Tag **und** Monat Pflicht (anders als bei Personen,
  wo beide optional sind — hier erzwingt die Action, was die DB nur
  erlaubt); gleiche Tag-passt-zu-Monat-Validierung wie
  `parsePersonFields` in `people.ts` (kann denselben
  `DAYS_IN_MONTH`-Ansatz wiederverwenden, kein Import zwischen den
  Dateien nötig, da trivial). Verstößt die DB gegen
  `unique(user_id, name)` → Fehlertext aus der Postgres-Fehlermeldung
  wie bei anderen `error.message`-Rückgaben in diesem Projekt.
- `updateOccasion(occasionId, _prevState, formData)`: lädt den
  bestehenden Namen zuerst (RLS-geschützt), lehnt ab, wenn er in
  `SYSTEM_OCCASION_NAMES` steht ("Dieser Anlass kann nicht bearbeitet
  werden."); sonst gleiche Validierung wie `createOccasion`, Update
  auf `name`/`recurring_day`/`recurring_month`.
- Kein `deleteOccasion` (Non-Goal).

### `convertPastGifts` generalisieren

Dritter `else if`-Zweig nach den bestehenden Weihnachten-/
Geburtstag-Fällen: Anlass ist **nicht** in `SYSTEM_OCCASION_NAMES`
und hat `recurring_day`/`recurring_month` gesetzt →
`findRecentOccurrence(recurring_day, recurring_month, now)` wie bei
Geburtstag, gleiche Update-Logik. Dafür muss die Supabase-Query in
`convert-past-gifts.ts` (Zeile 36) `occasions(name)` um
`recurring_day, recurring_month` erweitern.

### UI-Komponenten

- `src/components/occasion-form.tsx` (neu): Props `{ action:
  typeof createOccasion-artige Bindung; initialValues?: {...} }` —
  Name-Input, zwei Zahlen-Inputs (Tag/Monat, beide `required`,
  gleiche `form-stagger`/Fehler-Darstellung wie `PersonForm`).
  Wiederverwendet von Anlegen (`createOccasion` gebunden) und
  Bearbeiten (`updateOccasion.bind(null, occasionId)` gebunden,
  `initialValues` aus der bestehenden Zeile).
- `src/components/occasion-list-card.tsx` (neu): die "Eigene
  Anlässe"-Karte selbst. Props `{ occasions: { id: string; name:
  string; recurringDay: number | null; recurringMonth: number | null }[] }`
  (**nur eigene Anlässe, Weihnachten/Geburtstag werden schon vor dem
  Übergeben an diese Komponente herausgefiltert** — sie erscheinen in
  dieser Karte gar nicht). Leer → `surface-dashed`-Platzhalter "+
  Anlass anlegen" (gleiches Muster wie die leere Personen-Kachel).
  Nicht-leer → Liste mit Name + `Tag.Monat` + "Bearbeiten"-Button pro
  Zeile, öffnet ein `Modal` mit `OccasionForm` (gebunden an
  `updateOccasion`), analog zum Bearbeiten-Modal von `GiftItem`.
  **Entscheidung (Builder-Check):** `recurringDay`/`recurringMonth`
  sind absichtlich nullable, nicht required — `createOccasion`
  erzwingt das Datum zwar für alles, was über diese UI entsteht, aber
  die Intent-Sektion hält fest, dass schon heute ohne UI angelegte
  Zeilen mit `name` außerhalb von `SYSTEM_OCCASION_NAMES` und ohne
  Datum existieren können (z. B. manuell im SQL-Editor). Die Karte
  zeigt für so eine Zeile statt `Tag.Monat` den Text "Kein Datum,
  bitte ergänzen" und `OccasionForm` startet dafür mit leeren
  Tag/Monat-Feldern statt mit `defaultValue`-Fehlern zu crashen — eine
  bewusste, kleine Vorkehrung statt eines ungetesteten Sonderfalls.
- `DashboardOverview` (`src/components/dashboard-overview.tsx`):
  bekommt eine neue, von `occasions`/`showAnlaesseCard` unabhängige
  Prop (z. B. `customOccasions`) und rendert `OccasionListCard`
  **immer** (nicht an `showAnlaesseCard` gekoppelt). Neuer Button "+ Anlass
  anlegen" in der Kopfzeile neben "+ Person anlegen"/"+ Idee
  erfassen", öffnet ein drittes Modal mit `OccasionForm` (gebunden an
  `createOccasion`), gleiches Zustands-/Toast-Muster wie
  `handlePersonSaved`/`handleGiftSaved`.
  **Entscheidung (Builder-Check):** Im aktuellen JSX liegen die
  "Nächste Anlässe"-Karte und `PersonSearchList` als zwei gleich­
  rangige Kinder in einer einzelnen `flex flex-wrap`-Zeile. Damit
  "Eigene Anlässe" beim Umbruch auf schmalen Bildschirmen zuverlässig
  *unter* "Nächste Anlässe" bleibt (und nicht neben/unter
  `PersonSearchList` landet), bekommen beide Anlässe-Karten einen
  gemeinsamen `flex flex-col gap-6`-Wrapper, der als ein einzelnes
  Kind neben `PersonSearchList` in der bestehenden Zeile steht —
  "Nächste Anlässe" bleibt darin weiterhin bedingt gerendert, der
  Wrapper selbst immer.
- `src/app/dashboard/page.tsx`: filtert die geladenen `occasions`
  nach `!SYSTEM_OCCASION_NAMES.includes(name)` für die neue Prop, lädt
  dafür zusätzlich `recurring_day, recurring_month` in der
  bestehenden `occasions`-Query (Zeile 40–43).

## Was dem:der Umsetzer:in überlassen bleibt

- Exakte UI-Texte/Copy (Button-Beschriftungen, Fehlermeldungen über
  die oben genannten Beispiele hinaus).
- Ob `SYSTEM_OCCASION_NAMES` in einer neuen `src/lib/occasions.ts`
  oder direkt am Kopf von `src/app/actions/occasions.ts` liegt.
- Exakte Reihenfolge der eigenen Anlässe in der Liste (z. B. nach
  Name oder nach nächstem Datum — beides vertretbar, keine
  funktionale Konsequenz).
- Tests, mindestens: `createOccasion`/`updateOccasion` lehnen
  reservierte Namen ab; `updateOccasion` lehnt Bearbeiten von
  Weihnachten/Geburtstag ab, selbst mit deren echter `occasionId`;
  Tag/Monat-Validierung (ungültige Kombination, fehlendes Feld);
  `convertPastGifts` verschiebt ein besorgtes Geschenk zu einem
  eigenen Anlass mit vergangenem Datum, lässt eins mit zukünftigem
  Datum unangetastet, und lässt einen eigenen Anlass **ohne** Datum
  (sollte durch die Pflichtfeld-Regel eigentlich nicht vorkommen,
  aber defensiv) unangetastet statt abzustürzen.
