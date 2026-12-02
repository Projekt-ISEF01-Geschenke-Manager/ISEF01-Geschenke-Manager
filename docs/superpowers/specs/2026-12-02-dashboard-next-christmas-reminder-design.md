# Weihnachten-Status: nächster Mail-Termin im Dashboard

Ergänzt den Rest von Wireframe-Annotation 6
([#78](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/78),
Frontend gemäß Wireframes): der Versand der Weihnachts-Statusmail selbst
ist bereits gebaut ([#2](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/2),
`send-christmas-status.ts`), aber das Dashboard zeigt bisher nicht an,
wann die nächste dieser Mails kommt.

## Intent

Im bestehenden Weihnachten-Status-Block auf `/dashboard`
(`src/components/dashboard-overview.tsx:136-165`) zusätzlich anzeigen,
wann die nächste Weihnachts-Statusmail verschickt wird - exakt wie im
Wireframe.

## Goals

- Im Weihnachten-Status-Block (unverändert nur sichtbar, wenn
  `weihnachtenPeopleCount > 0`) erscheint unterhalb von "Status je Person
  ansehen" die Zeile "Nächste Erinnerung per E-Mail: {Tag}. {Monat}, 8:00
  Uhr".
- Die Zeile erscheint nur, wenn `user.email_confirmed_at` gesetzt ist UND
  `user.user_metadata?.remind_christmas !== false` - dieselbe Bedingung,
  unter der `sendChristmasStatusOverview` tatsächlich verschickt, damit
  Dashboard und Mail-Realität nie auseinanderlaufen.
- Das angezeigte Datum ist dasselbe, das der Cron-Job tatsächlich
  verwendet (1.11./1.12./15.12.) - eine gemeinsame Quelle in
  `src/lib/upcoming.ts`, kein zweiter, separat gepflegter Datensatz.
- Sind alle drei Termine der laufenden Saison bereits vorbei, wird der 1.
  November des Folgejahres angezeigt (gleiches Jahresumbruch-Muster wie
  `daysUntilNextOccurrence`).

## Non-Goals

- Keine entsprechende Anzeige für Geburtstage (siehe Approaches unten -
  bewusst verworfen).
- Keine Änderung an der bestehenden Sichtbarkeits-Bedingung des
  Weihnachten-Status-Blocks selbst (`peopleCount > 0`).
- Keine Änderung am Versandverhalten von `sendChristmasStatusOverview` -
  nur die Zieldaten-Konstante wandert an einen gemeinsam nutzbaren Ort.

## Anti-Goals

- Die Zeile darf nie angezeigt werden, wenn tatsächlich keine weitere
  Mail mehr folgt (unbestätigte Adresse, `remind_christmas === false`).

## Constraints

- Monatsname über das bestehende `monthName()` aus `src/lib/format.ts`
  (voller Name, z. B. "November") - kein neues Datumsformat einführen.
- "8:00 Uhr" ist der im Lastenheft (A7) genannte Nominal-Termin, nicht
  die tatsächliche UTC-Cron-Zeit - dieselbe, bereits akzeptierte
  Abweichung wie bei der Geburtstagserinnerung (siehe
  `docs/superpowers/specs/2026-11-24-christmas-status-overview-design.md`).

## Approaches (besprochen)

- **Zeile auch für Geburtstage generalisieren** - verworfen: die
  Geburtstagsmail ist eine monatliche Sammel-Mail (1. jedes Monats,
  `send-birthday-reminders.ts`), die alle Personen mit Geburtstag im
  jeweils nächsten Monat auflistet. Für eine nahe bevorstehende
  Geburtstagsperson wäre die "nächste relevante Mail" oft schon
  verschickt (z. B. Geburtstag in 12 Tagen im selben Monat -> die
  zuständige Mail ging am 1. des Vormonats raus) - eine korrekte Anzeige
  würde entweder die Vergangenheit als "kommend" ausgeben oder auf "in
  einem Jahr" springen. Beides verwirrend statt hilfreich, vom Wireframe
  auch nicht verlangt. **Gewählt:** nur Weihnachten.
- **Zieldaten-Konstante duplizieren** (einfachste Änderung) vs. **nach
  `upcoming.ts` verschieben und von beiden Stellen importieren** -
  **gewählt:** verschieben, damit Versand und Anzeige nie
  unterschiedliche Daten verwenden können.

## Was dem:der Umsetzer:in überlassen bleibt

- Exakte Tailwind-Klassen/Position der neuen Zeile (Design-System-Token
  gemäß `AGENTS.md`/`DESIGN-DARKMODE.md`, konsistent zur bestehenden
  "Status je Person ansehen"-Zeile).
- Exakter Name der neuen Hilfsfunktion in `upcoming.ts`.
