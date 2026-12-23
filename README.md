<p align="center">
  <img src="docs/readme/banner.webp" alt="Giftwise – Klug schenken. Geschenkideen an einem Ort." width="100%">
</p>

<h1 align="center">Giftwise · Geschenke-Manager</h1>

<p align="center">
  Geschenkideen das ganze Jahr sammeln, Anlässe im Blick behalten und gemeinsam schenken.
</p>

<p align="center">
  <a href="https://gift-wise.de"><strong>App öffnen</strong></a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#projektstand">Projektstand</a> ·
  <a href="#stack">Stack</a> ·
  <a href="#setup">Setup</a>
</p>

<p align="center">
  <a href="https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/actions/workflows/ci.yml"><img src="https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/actions/workflows/security.yml"><img src="https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/actions/workflows/security.yml/badge.svg?branch=main" alt="Security"></a>
  <img src="https://img.shields.io/badge/Next.js-App%20Router-000000?logo=nextdotjs" alt="Next.js App Router">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
</p>

## Highlights

- **Alles im Blick** – Personen, Geburtstage, anstehende Anlässe und Geschenkstatus in einer übersichtlichen Startseite.
- **Geschenkideen & Verlauf** – Ideen mit Links, Bildern und Aufgaben sammeln, frühere Geschenke nachtragen, bearbeiten und löschen.
- **Passende Vorschläge** – Neue Ideen aus Interessen, vorhandenen Ideen und dem Geschenkverlauf ableiten.
- **Gemeinsam planen** – Geschenkideen per widerrufbarem Link teilen, auch mit Menschen ohne eigenes Konto.
- **Rechtzeitig erinnern** – Geburtstags- und Weihnachts-Erinnerungen per E-Mail erhalten.
- **Dein Look** – Sechs Farbpaletten, Hell- und Dunkelmodus sowie eine responsive Oberfläche.

## Screenshots

### Übersicht · Hell & Dunkel

<p align="center">
  <img src="docs/readme/dashboard.webp" alt="Übersicht im hellen Design: anstehende Anlässe, Weihnachtsfortschritt und Personen" width="100%">
</p>

<p align="center">
  <img src="docs/readme/dashboard-dark.webp" alt="Dieselbe Übersicht im dunklen Design" width="100%">
</p>

### Geschenkverlauf & Einstellungen

| Frühere Geschenke und Ideenvorschläge | Individuelle Einstellungen |
| :---: | :---: |
| <img src="docs/readme/history.webp" alt="Frühere Geschenke mit Bearbeiten und Löschen sowie personalisierte Ideenvorschläge" width="100%"> | <img src="docs/readme/settings.webp" alt="Einstellungen für Erinnerungsmails und reduzierte Animationen" width="100%"> |

### Gesamtliste

Alle Personen, Ideen und früheren Geschenke auf einen Blick – auch als HTML-Datei zum Speichern oder Drucken.

<p align="center">
  <img src="docs/readme/list.webp" alt="Gesamtliste mit Geschenkideen, früheren Geschenken und Exportoptionen" width="100%">
</p>

### Geteilte Links

Ausgewählte Personen freigeben, damit Familie und Freunde gemeinsam planen können.

<p align="center">
  <img src="docs/readme/share.webp" alt="Geteilte Links erstellen und verwalten" width="100%">
</p>

*Die Screenshots stammen aus dem Demo-Konto mit Beispieldaten. Geburtsjahre wurden für die Darstellung ausgeblendet.*

## Projektstand

Der MVP (IM-4.1) ist umgesetzt. [Die Zuordnung A1–A12](docs/anforderungen.md) zeigt den Stand im Code und bekannte Abweichungen von den GitHub-Issues. Der Originalwortlaut des ISEF01-Projektberichts liegt nicht im Repo; eine vollständige Anforderungsabdeckung ist damit nicht bestätigt. Stand vom 23. Dezember 2026.

### Umgesetzt in `main`

| Bereich | Was schon funktioniert |
| --- | --- |
| Konto | Registrierung mit E-Mail-Bestätigung, Anmeldung und Passwort-Reset. |
| Personen & Geschenkideen | Geburtstage, Interessen und Notizen hinterlegen. Ideen per Schnelleingabe mit Text, Link und Anlass erfassen, beim Bearbeiten ein Bild ergänzen und Ideen als besorgt markieren. Auf der Personenseite schlägt die App aus Interessen, früheren Geschenken und vorhandenen Ideen die fünf passendsten neuen Ideen vor (jeweils mit Quelle, ohne bereits Erfasstes), die sich mit einem Klick übernehmen lassen. Zu jeder Idee lassen sich über den eingeklappten Bereich „Aufgaben“ eigene Aufgaben oder Vorschläge (z. B. „Karte schreiben“, „Einpacken“) anlegen, abhaken und löschen. |
| Anlässe & Geschenkverlauf | Geburtstag und Weihnachten sind fest vorgegeben. Eigene jährlich wiederkehrende Anlässe lassen sich ergänzen. Der tägliche Job übernimmt besorgte Geschenke mit dem Anlassdatum in den Verlauf, wenn der Anlass einen bis drei Kalendertage zurückliegt. Am Anlass selbst oder außerhalb dieses Fensters findet keine automatische Übernahme statt. Frühere Geschenke lassen sich auch manuell nachtragen sowie bearbeiten und löschen. Auf der Personenseite stehen Ideen und Geschenkverlauf nebeneinander bzw. untereinander. |
| [Gesamtliste](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/pull/238) | Personen, Geschenkideen und frühere Geschenke auf einer Seite ansehen, drucken oder als HTML-Datei herunterladen. |
| Teilen | Per widerrufbarem Link können andere ohne Konto Ideen abhaken und ihren Namen dazuschreiben. |
| Erinnerungen | Die Geburtstagsmail listet am Monatsersten die Geburtstage des nächsten Monats mit bereits erfassten Ideen. Die Weihnachtsmail zeigt am 1. November, 1. Dezember und 15. Dezember den Kaufstatus je eingeplanter Person. Die Mails werden nur an den genannten Terminen verarbeitet; am Folgetag gibt es keine automatische Nachholung. Beide Mailtypen lassen sich getrennt schalten und einzelne Personen ausnehmen. |
| Darstellung | Mobile und Desktop-Ansicht mit sechs Farbpaletten, Hell- und Dunkelmodus sowie reduzierbaren Animationen. |
| Einstellungen | Unter „Einstellungen“ lassen sich Geburtstags- und Weihnachtserinnerungen getrennt ein- und ausschalten sowie Farbpalette, Hell-/Dunkelmodus und reduzierte Animationen wählen. |
| Admin | Ein Konto mit `app_metadata.is_admin` sieht unter `/admin` die Konten (außer markierten Testkonten) mit E-Mail, Registrierungsdatum und Bestätigungsstatus. Admins können andere Konten einschließlich ihrer hochgeladenen Geschenkbilder löschen. Personen, Ideen und Geschenke der Nutzer:innen zeigt der Bereich nicht ([Spec](docs/superpowers/specs/2026-11-24-admin-account-design.md)). |
| Rechtliches | Das [Impressum](https://gift-wise.de/impressum) nennt Anbieter und Kontakt. Die [Datenschutzerklärung](https://gift-wise.de/datenschutz) beschreibt die aktuellen Funktionen, Dienstleister und Datenübermittlungen. |

### Abgabeumfang

Der MVP ist im Code umgesetzt. Die formale Abnahme und Dokumentation der Testergebnisse sind davon getrennt zu betrachten. Die Ideenvorschläge ([#85](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/85), [#27](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/27)) sind umgesetzt und zeigen die Top 5. Eine KI-Erweiterung ist als Ausblick in [#255](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/255) festgehalten und nicht Teil des Abgabeumfangs.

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
- [Vercel](https://vercel.com) – Hosting mit Serverfunktionen in Frankfurt (`fra1`) und täglicher Cron-Aufruf für Kontenbereinigung, Geschenkverlauf und Erinnerungsmails
- [Vitest](https://vitest.dev) + [Testing Library](https://testing-library.com) – Tests

## Setup

Vorausgesetzt sind Node.js 22 und ein Supabase-Projekt.

1. Abhängigkeiten mit `npm ci` installieren.
2. `.env.example` nach `.env.local` kopieren und die Supabase-Projekt-URL und
   Schlüssel eintragen. `NEXT_PUBLIC_SUPABASE_ANON_KEY` ist der Schlüssel, den
   das Supabase-Dashboard als *Publishable key* führt (bei älteren Projekten
   *anon key*). `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY` und
   `CRON_SECRET` bleiben serverseitig. Für die Erinnerungsmails
   `RESEND_API_KEY` und `RESEND_FROM_EMAIL` konfigurieren.
   `NEXT_PUBLIC_SITE_URL` ist die Basisadresse der App (lokal
   `http://localhost:3000`, in Produktion z. B. `https://gift-wise.de`, ohne
   abschließenden Schrägstrich). Ohne sie verwendet die App
   `http://localhost:3000` für die an Supabase übergebenen Redirect-Ziele
   und für App-Links in Erinnerungsmails. Die in Schritt 4 dokumentierten
   Auth-Vorlagen verwenden hingegen die *Site URL* des Supabase-Projekts.
3. Die SQL-Migrationen aus [`supabase/migrations/`](supabase/migrations/) in
   chronologischer Reihenfolge auf das Supabase-Projekt anwenden. Sie richten
   unter anderem die Tabellen, Zugriffsregeln und den Storage-Bucket
   `gift-images` ein. Details stehen im [Datenbankschema](docs/database-schema.md)
   und im [Auth-Flow](docs/auth-flow.md).
4. Supabase Auth im Dashboard konfigurieren (diese Einstellungen liegen
   außerhalb des Repositorys, ohne sie funktionieren Bestätigungs- und
   Reset-Links nicht):
   - **Authentication → Sign In / Providers → Email:** E-Mail-Anmeldung und
     *Confirm email* aktivieren. Die App erwartet, dass neue Konten ihre
     E-Mail-Adresse über einen Bestätigungslink verifizieren.
   - **Authentication → URL Configuration:** *Site URL* auf die Basisadresse
     der App setzen (derselbe Wert wie `NEXT_PUBLIC_SITE_URL`, ohne
     abschließenden Schrägstrich). Unter *Redirect URLs* die konkrete
     `<SITE_URL>/auth/confirm`-URL freigeben. Die App übergibt diese URL bei
     Registrierung (`emailRedirectTo`) und Passwort-Reset (`redirectTo`).
     Für lokale Auth-Tests ein separates Supabase-Testprojekt mit separaten
     Schlüsseln in `.env.local` verwenden: Site URL und
     `NEXT_PUBLIC_SITE_URL` auf `http://localhost:3000` setzen,
     `http://localhost:3000/auth/confirm` freigeben. In Produktion beide
     Basisadressen auf `https://gift-wise.de` setzen und
     `https://gift-wise.de/auth/confirm` freigeben. Die Produktions-Site-URL
     nicht für lokale Tests ändern.
   - **Authentication → Emails → Templates:** In den Vorlagen *Confirm sign up*
     und *Reset password* den Link auf die eigene Route zeigen lassen und den
     Token-Hash mitgeben:
     `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup` bzw.
     `...&type=recovery`. Die Route `src/app/auth/confirm/route.ts` ruft damit
     `verifyOtp` auf. Der Standard-Link `{{ .ConfirmationURL }}` passt dazu
     nicht. `{{ .SiteURL }}` ist die feste Site URL des Supabase-Projekts,
     nicht die beim einzelnen Request übergebene Redirect URL. Eine zusätzlich
     erlaubte localhost-Redirect-URL allein lässt die Links eines
     Produktionsprojekts daher nicht auf localhost zeigen. Hintergrund: [Supabase-E-Mail-Vorlagen](https://supabase.com/docs/guides/auth/auth-email-templates).
   - **Authentication → Emails → SMTP Settings:** Eigenen SMTP-Server
     aktivieren, damit Konto-Mails über Resend laufen: Host `smtp.resend.com`,
     Port `465`, Benutzer `resend`, Passwort ist ein Resend-API-Schlüssel;
     als Absender eine E-Mail-Adresse unter einer bei Resend verifizierten Domain verwenden.
     Mehr dazu im [Auth-Flow](docs/auth-flow.md).
5. Mit `npm run dev` starten und [localhost:3000](http://localhost:3000) öffnen.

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
