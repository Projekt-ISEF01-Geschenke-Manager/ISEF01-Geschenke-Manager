# Giftwise · Geschenke-Manager

Geschenkideen übers Jahr sammeln, vor dem Geburtstag wiederfinden und mit der Familie abstimmen, wer was besorgt. Giftwise merkt sich auch, welche Geschenke eine Person früher bekommen hat.

**[App öffnen](https://gift-wise.de)** · [Projektstand](#projektstand) · [Stack](#stack) · [Setup](#setup) · [Qualitätssicherung](#qualitätssicherung)

## Projektstand

Der MVP (IM-4.1) ist umgesetzt. Stand vom 6. Dezember 2026.

### ✅ Umgesetzt in `main`

| Bereich | Was schon funktioniert |
| --- | --- |
| Konto | Registrierung mit E-Mail-Bestätigung, Anmeldung und Passwort-Reset. |
| Personen & Geschenkideen | Geburtstage, Interessen und Notizen hinterlegen. Ideen mit Anlass, Link oder Bild sammeln und als besorgt markieren. |
| Eigene Anlässe & Verlauf | Jährliche Termine anlegen und bearbeiten. Nach dem Anlass erscheinen besorgte Geschenke im Verlauf. Frühere Geschenke lassen sich nachtragen. |
| [Gesamtliste](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/pull/238) | Personen, Geschenkideen und frühere Geschenke auf einer Seite ansehen, drucken oder als HTML-Datei herunterladen. |
| Teilen | Per widerrufbarem Link können andere ohne Konto Ideen abhaken und ihren Namen dazuschreiben. |
| Wichteln | Gruppen mit Budget, Termin und Ausschlusspaaren anlegen. Über einen persönlichen Link die eigene Zuordnung ansehen und die Wunschliste bearbeiten. |
| Erinnerungen | Geburtstags- und Weihnachtsmails getrennt schalten, Personen ausnehmen und bei anstehendem Weihnachtsversand den nächsten Termin im Dashboard sehen. |
| Darstellung | Mobile und Desktop-Ansicht mit sechs Farbpaletten, Hell- und Dunkelmodus sowie reduzierbaren Animationen. |
| Rechtliches | Das [Impressum](https://gift-wise.de/impressum) nennt Anbieter und Kontakt. Die [Datenschutzerklärung](https://gift-wise.de/datenschutz) beschreibt die aktuellen Funktionen, Dienstleister und Datenübermittlungen. |

### Noch offen

| Status | Bereich | Was bis zum Abschluss fehlt |
| --- | --- | --- |
| ⬜ Offen | [Aufgabenliste](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/94) | Offene Aufgaben zu Geschenkideen als Checkliste verwalten. |
| ⬜ Offen | [Ideenvorschläge](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/85) | Passende Ideen aus früheren Geschenken ableiten. |
| ⬜ Offen | [Wichtel-Beitritt](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/178) | Namen beim freien Beitritt bestätigen und selbst eingetragene Personen in der Gruppenverwaltung kennzeichnen. |
| ⬜ Offen | [Wichtel-Link](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/178) | Persönlichen Zugangslink per E-Mail verschicken. |
| ⬜ Offen | [Wichtel-Auslosung](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/178) | Alle Zuordnungen in einer einzigen Datenbanktransaktion speichern. |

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
