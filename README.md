# Giftwise · Geschenke-Manager

Geschenkideen übers Jahr sammeln, vor dem Geburtstag wiederfinden und mit der Familie abstimmen, wer was besorgt. Giftwise merkt sich auch, welche Geschenke eine Person früher bekommen hat.

**[App öffnen](https://gift-wise.de)** · [Projektstand](#projektstand) · [Stack](#stack) · [Setup](#setup) · [Qualitätssicherung](#qualitätssicherung)

## Projektstand

Der MVP (IM-4.1) ist umgesetzt. Von den zwölf Anforderungen für Thema E
„Geschenke-Manager“ im ISEF01-Projektbericht sind **alle zwölf im Code
abgedeckt**. Stand vom 13. Dezember 2026.

### ✅ Umgesetzt in `main`

| Bereich | Was schon funktioniert |
| --- | --- |
| Konto | Registrierung mit E-Mail-Bestätigung, Anmeldung und Passwort-Reset. |
| Personen & Geschenkideen | Geburtstage, Interessen und Notizen hinterlegen. Ideen per Schnelleingabe mit Text, Link und Anlass erfassen, beim Bearbeiten ein Bild ergänzen und Ideen als besorgt markieren. Auf der Personenseite schlägt die App aus Interessen, früheren Geschenken und vorhandenen Ideen die fünf passendsten neuen Ideen vor (jeweils mit Quelle, ohne bereits Erfasstes), die sich mit einem Klick übernehmen lassen. Zu jeder Idee lassen sich über den eingeklappten Bereich „Aufgaben“ eigene Aufgaben oder Vorschläge (z. B. „Karte schreiben“, „Einpacken“) anlegen, abhaken und löschen. |
| Anlässe & Geschenkverlauf | Geburtstag und Weihnachten sind fest vorgegeben. Eigene jährlich wiederkehrende Anlässe lassen sich ergänzen. Nach einem datierten Anlass übernimmt der tägliche Job besorgte Geschenke mit Anlassdatum in den Verlauf. Frühere Geschenke lassen sich auch manuell nachtragen. Auf der Personenseite stehen Ideen und Geschenkverlauf nebeneinander bzw. untereinander. |
| [Gesamtliste](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/pull/238) | Personen, Geschenkideen und frühere Geschenke auf einer Seite ansehen, drucken oder als HTML-Datei herunterladen. |
| Teilen | Per widerrufbarem Link können andere ohne Konto Ideen abhaken und ihren Namen dazuschreiben. |
| Erinnerungen | Die Geburtstagsmail listet am Monatsersten die Geburtstage des nächsten Monats mit bereits erfassten Ideen. Die Weihnachtsmail zeigt am 1. November, 1. Dezember und 15. Dezember den Kaufstatus je eingeplanter Person. Beide Mailtypen lassen sich getrennt schalten und einzelne Personen ausnehmen. |
| Darstellung | Mobile und Desktop-Ansicht mit sechs Farbpaletten, Hell- und Dunkelmodus sowie reduzierbaren Animationen. |
| Rechtliches | Das [Impressum](https://gift-wise.de/impressum) nennt Anbieter und Kontakt. Die [Datenschutzerklärung](https://gift-wise.de/datenschutz) beschreibt die aktuellen Funktionen, Dienstleister und Datenübermittlungen. |

### Für die Abgabe noch offen

Nichts mehr. Die Ideenvorschläge ([#85](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/85), [#27](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/27)) sind umgesetzt und zeigen die Top 5. Eine KI-Erweiterung ist als Ausblick in [#255](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/255) festgehalten und nicht Teil des Abgabeumfangs.

## Zusatzfunktion · Wichteln

Wichteln ist eine freiwillige Erweiterung außerhalb des Abgabeumfangs. Gruppen
können ein Budget, einen Termin und Ausschlusspaare festlegen. Nach der Auslosung
sehen Teilnehmende über ihren persönlichen Link die eigene Zuordnung und können
ihre Wunschliste bearbeiten. Ideen zur Weiterentwicklung stehen in [Issue #178](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/178).

## Qualitätssicherung

GitHub Actions führt bei Pull Requests gegen `main` ESLint, Vitest, einen
Produktionsbuild, einen Abhängigkeitsaudit, CodeQL und inkrementelle Mutationstests
mit Stryker aus. Codacy ergänzt die automatisierten PR-Prüfungen.

## Stack

- [Next.js](https://nextjs.org) (TypeScript, App Router, Server Actions) – Frontend + Backend
- [Tailwind CSS](https://tailwindcss.com) – Styling
- [Supabase](https://supabase.com) – PostgreSQL, Authentifizierung, Row Level Security und Storage für hochgeladene Bilder
- [Resend](https://resend.com) – Versand von Konto-E-Mails über Supabase Auth sowie von Geburtstags- und Weihnachts-Erinnerungen
- [Vercel](https://vercel.com) – Hosting und täglicher Cron-Aufruf für Kontenbereinigung, Geschenkverlauf und Erinnerungsmails
- [Vitest](https://vitest.dev) + [Testing Library](https://testing-library.com) – Tests

## Setup

Vorausgesetzt sind Node.js 22 und ein Supabase-Projekt.

1. Abhängigkeiten mit `npm ci` installieren.
2. `.env.example` nach `.env.local` kopieren und die Supabase-Projekt-URL und
   Schlüssel eintragen. `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY` und
   `CRON_SECRET` bleiben serverseitig. Für die Erinnerungsmails
   `RESEND_API_KEY` und `RESEND_FROM_EMAIL` konfigurieren.
3. Die SQL-Migrationen aus [`supabase/migrations/`](supabase/migrations/) in
   chronologischer Reihenfolge auf das Supabase-Projekt anwenden. Sie richten
   unter anderem die Tabellen, Zugriffsregeln und den Storage-Bucket
   `gift-images` ein. Details stehen im [Datenbankschema](docs/database-schema.md)
   und im [Auth-Flow](docs/auth-flow.md).
4. Mit `npm run dev` starten und [localhost:3000](http://localhost:3000) öffnen.

Lokale Prüfungen:

```bash
npm test
npm run lint
npm run build
npm run test:mutation
```

## Projektstruktur

```
src/
  app/                    Next.js App Router (Seiten, Server Actions)
    actions/              Server Actions für Konto, Personen, Ideen, Freigaben, Einstellungen, Admin und Wichteln
    api/cron/daily/        Täglicher Cron-Endpunkt, per CRON_SECRET geschützt
    dashboard/            Übersicht, Personendetails, geteilte Links, Wichtel-Gruppen und Einstellungen
      gesamtliste/        Personenübersicht mit Druckansicht und HTML-Export
    teilen/[token]/       Öffentliche, anonyme Ansicht geteilter Ideen
    wichteln/g/[inviteToken]/   Öffentliche Beitreten-Seite einer Wichtel-Gruppe
    wichteln/p/[claimToken]/    Öffentliche, persönliche Seite (Zuordnung + eigene Wunschliste)
  components/             UI-Komponenten
  lib/
    supabase/             Supabase-Client (Browser, Server, Service-Role)
    cron/                 Kontenbereinigung, Geschenkverlauf, Erinnerungsmails
    link-preview.ts       Serverseitiger Abruf von Linkvorschaubildern
    rate-limit.ts         Zentrales Rate-Limiting (Login/Registrierung/Reset/geteilte Ansicht/Wichteln)
    wichtel-draw.ts       Zufällige Zuordnung ohne Selbstzuordnung, mit Ausschlusspaaren
  proxy.ts                Next.js 16 Nachfolger von middleware.ts - hält die Auth-Session aktuell
supabase/
  migrations/             SQL-Migrationen (per Supabase-CLI oder Dashboard-SQL-Editor anzuwenden)
docs/                     Hintergrund zu Schema (database-schema.md) und Auth-Flow (auth-flow.md)
DESIGN-DARKMODE.md        Design-System: Farb-Tokens, Paletten, Komponenten, Animationen
CHANGELOG.md              Automatisch bei jedem gemergten PR aktualisiert
SECURITY.md               Private Vulnerability Reporting (GitHub)
```

## Projekt und Kontakt

Giftwise ist ein Studienprojekt der IU Internationalen Hochschule im Kurs **ISEF01 – Projekt Software Engineering**, Thema E. Für Fragen zum Projekt erreichst du das Team unter [kontakt@gift-wise.de](mailto:kontakt@gift-wise.de).

[Changelog](CHANGELOG.md) · [GitHub-Meilensteine](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/milestones) · [Sicherheitslücke melden](SECURITY.md)
