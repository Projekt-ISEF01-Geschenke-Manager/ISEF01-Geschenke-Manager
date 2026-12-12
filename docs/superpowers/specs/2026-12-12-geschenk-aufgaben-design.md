# Aufgaben pro Geschenkidee

Umsetzt: [#94](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/94)
(Offene Aufgaben zu Geschenkideen, A4 Teil 2, App Stufe 3).

## Intent

Eine Idee hat heute nur den Status offen/besorgt. Was bis dahin noch zu tun
ist ("Größe klären", "Karte schreiben", "Einpacken"), lässt sich nirgends
festhalten. Auf jeder Ideenkarte steht stattdessen der Platzhalter
"Aufgaben folgen in einer späteren Ausbaustufe (#94)". Ziel ist die
abhakbare Aufgabenliste je Idee, die #94 verlangt. Sie schließt A4 ab und
ist der letzte offene Punkt der Zeile "Anlass, Kaufstatus & Aufgaben" in
der README-Tabelle "Für die Abgabe noch offen".

## Goals

- Auf der Ideenkarte (Personenseite) lassen sich Aufgaben hinzufügen,
  abhaken, wieder öffnen und löschen.
- Der Platzhalter-Text auf der Karte entfällt, die Liste steht an seiner
  Stelle.
- Aufgaben gehören einer Idee und verschwinden mit ihr.
- README: Die Zeile "Teilweise umgesetzt" wird zu umgesetzt (nur wenn
  danach nichts anderes fehlt), das Issue-Akzeptanzkriterium wird abgehakt.

## Non-Goals

- Kein Zähler "2 von 3 erledigt" auf der Karte oder in der Übersicht.
- Keine Aufgaben in der Weihnachts-/Geburtstagsmail und nicht auf der
  geteilten Ansicht (`/teilen/[token]`).
- Aufgaben nicht bearbeitbar (Text ändern) und nicht umsortierbar. Bei
  Tippfehlern löschen und neu anlegen.
- Keine Verknüpfung mit dem Status: Abhaken aller Aufgaben setzt die Idee
  nicht auf besorgt und umgekehrt.

## Anti-Goals

- Die Aufgabenliste darf die Karte nicht schwerer bedienbar machen:
  Besorgt/Bearbeiten/Löschen bleiben unverändert und gleich prominent.
- Doppelte Klicks dürfen keine doppelten Aufgaben oder falsche Löschungen
  erzeugen (Muster aus #157/#168: gesperrte Buttons mit Ladetext).

## Constraints

- Design-System aus `AGENTS.md`: Farben nur über Tokens, Eingabefelder und
  Buttons mit den vorhandenen Klassen (`btn`, `btn-sm`, Eingabefeld-Muster
  aus `gift-item.tsx`), Animationen nur über die bestehenden Helfer
  (`useRemoveAnimation` fürs Löschen, `anim-in`, `prefers-reduced-motion`
  beachten). Skeleton und Texte auf Deutsch.
- Zugriffsregeln wie bei `gifts`: Row Level Security, jede:r sieht und
  ändert nur eigene Zeilen (`auth.uid() = user_id`).
- Server Actions im Stil von `src/app/actions/gifts.ts` (RLS statt
  manueller Besitzprüfung, `revalidatePath("/dashboard", "layout")`).
- PR-Titel `Feature: …`, Merge-Commit (siehe `AGENTS.md`).

## Approaches

1. **Eigene Tabelle `gift_tasks` (gewählt).** Eine Zeile je Aufgabe.
   Einzelne Aufgaben lassen sich unabhängig ändern, spätere Auswertungen
   (Zähler, Mails, Teilen) sind ohne Umbau möglich. Kosten: neue Migration
   und eine Abfrage mehr (als eingebettetes Select, kein zweiter Aufruf).
2. **JSON-Liste als neue Spalte in `gifts`.** Keine neue Tabelle, aber jede
   Änderung schreibt die ganze Liste neu, schnelle Klicks können sich
   überschreiben, Auswertungen werden umständlich. Verworfen.
3. **Freitext zeilenweise in einer Textspalte.** Am wenigsten Aufwand, aber
   fehleranfällig und kein echtes Abhaken. Verworfen. (Genau diese Spalte,
   `gifts.open_tasks`, gab es schon und wurde mit der Migration
   `20261029210000` wieder entfernt, siehe `docs/database-schema.md`.)

Gewählt wurde 1, weil es sauber zum Modell mit eigenen Tabellen passt und
der Umfang durch die Non-Goals trotzdem klein bleibt.

## Design

**Datenbank** (neue Migration `supabase/migrations/20261212…_gift_tasks.sql`,
Doku-Eintrag in `docs/database-schema.md`):

```
gift_tasks
  id          uuid pk default gen_random_uuid()
  user_id     uuid not null references auth.users on delete cascade
  gift_id     uuid not null references gifts on delete cascade
  title       text not null (1 bis 200 Zeichen, getrimmt)
  done        boolean not null default false
  created_at  timestamptz not null default now()
```

Index auf `gift_id` und `user_id`. RLS mit je einer Policy für select,
insert, update, delete nach dem Muster von `gifts`. Die Reihenfolge ergibt
sich aus `created_at` (älteste oben).

**Server Actions** (`src/app/actions/gift-tasks.ts`): `addGiftTask`
(Formular, Zustand wie `GiftFormState`), `toggleGiftTask` (id, done) und
`deleteGiftTask` (id). Validierung: Titel nicht leer, höchstens 200
Zeichen. Fehler als Meldung unter der Liste.

**Laden:** Die Personenseite liest die Aufgaben mit dem bestehenden
Gift-Select mit (`gift_tasks(id, title, done, created_at)`), `Gift` in
`gift-item.tsx` bekommt `tasks`.

**Oberfläche:** Unten auf der Karte, wo der Platzhalter steht, in der
gestrichelten Trennlinie: je Aufgabe Kästchen + Text (erledigt:
durchgestrichen und `text-muted`) + kleines Löschen-Symbol mit
Zugänglichkeits-Label, darunter ein Eingabefeld "Neue Aufgabe …" mit
Button "Hinzufügen" (Ladetext "Wird hinzugefügt …"). Enter im Feld
sendet ab. Ohne Aufgaben zeigt die Karte nur das Eingabefeld.

**Tests** (Vitest, Muster aus `gifts.test.ts`): Actions (leerer Titel,
zu langer Titel, Erfolg, Fehler von Supabase) und eine Komponentenprüfung
für Abhaken/Hinzufügen, soweit das bestehende Setup Komponententests
zulässt.

## Left to the builder (eigene Entscheidungen, hier festgehalten)

- `docs/database-schema.md` kündigt `gift_tasks` bereits an ("Eigene Tabelle
  noch zu entwerfen") und erwähnt dort einen Zähler "1/2 erledigt". Der
  Zähler bleibt Non-Goal (Entscheidung der Nutzer:in), die Doku-Stellen
  werden auf den tatsächlichen Stand gebracht.
- Obergrenze von 200 Zeichen je Aufgabe ist eine Annahme. Eine Obergrenze
  der Anzahl je Idee gibt es nicht.
- Abhaken per optimistischem UI-Update über `useTransition`, wie beim
  Besorgt-Umschalter, nicht per Formular.
