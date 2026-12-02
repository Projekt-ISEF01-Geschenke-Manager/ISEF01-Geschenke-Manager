# ISEF01-Geschenke-Manager (Giftwise)

Projekt im Kurs ISEF01 – Projekt Software Engineering (IU Internationale Hochschule).
Thema E: Geschenke-Manager.

Live unter [gift-wise.de](https://gift-wise.de)

## Worum geht's

Giftwise hilft dabei, Geschenkideen für Freunde und Familie über das Jahr hinweg
festzuhalten, statt sie kurz vor Weihnachten oder dem Geburtstag aus dem Gedächtnis
zusammenzusuchen. Pro Person legt man Ideen mit Titel, Link und Anlass an, markiert sie
als offen oder schon besorgt, und kann die Liste per Link mit anderen teilen (z. B.
Geschwistern), damit niemand dasselbe Geschenk doppelt kauft.

## Funktionen

### Konto

| Feature | Details |
| --- | --- |
| Registrierung & Login | E-Mail-Bestätigung, Passwort zurücksetzen, neutrale Fehlermeldungen (nicht erkennbar, ob eine E-Mail existiert) |
| Rate-Limiting | Bei Login/Registrierung/Reset (QA5) |
| Konten-Bereinigung | Unbestätigte Konten werden nach 7 Tagen automatisch gelöscht (täglicher Cron-Job) |

### Personen & Geschenkideen

| Feature | Details |
| --- | --- |
| Personen anlegen | Name, optionaler Geburtstag (Tag und Monat zusammen, Geburtsjahr optional), Interessen-Tags und Notizen |
| Übersicht | Anstehende Anlässe (Geburtstage, Weihnachten) mit Countdown und Fortschritt ("X von Y schon besorgt") |
| Geschenkideen | Titel, Link und Anlass anlegen (Schnelleingabe oder ausführliches Formular), Status offen/besorgt per Klick umschalten, bearbeiten, mit Sicherheitsabfrage löschen |
| Frühere Geschenke | Besorgte Geschenke zu Geburtstag/Weihnachten rutschen automatisch dorthin, sobald der Anlass vorbei ist; Geschenke ohne festes Datum lassen sich manuell über „+ Geschenk nachtragen“ ergänzen ([#26](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/26), [#21](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/21)) |
| Bild-Upload | Beim Bearbeiten einer Idee ein eigenes Bild hochladen oder ersetzen (JPEG, PNG, WebP oder GIF, bis 4 MB). Das Bild erscheint auch in der geteilten Ansicht. |
| Automatische Linkvorschau | Giftwise übernimmt ein Vorschaubild, wenn die verlinkte Seite ein Open-Graph-Bild (`og:image`) bereitstellt und der Abruf gelingt. Fehlt die Vorschau bei einer bestehenden Idee, versucht Giftwise den Abruf beim nächsten Speichern erneut. Ein hochgeladenes Bild hat in beiden Ansichten Vorrang. |

### Geteilte Ansicht

| Feature | Details |
| --- | --- |
| Link-Teilen | Ideen für eine oder mehrere Personen teilen – ganz ohne Konto für die andere Seite (Token-basiert, kein Login nötig) |
| Gemeinsames Abhaken | Besucher:innen können Ideen ebenfalls als besorgt markieren, optional mit Namensangabe ("Max hat das schon besorgt"); serverseitig geprüft, dass nur Ideen der freigegebenen Personen geändert werden können; eigenes Rate-Limiting |
| Widerruf | Link jederzeit widerrufbar |

### Wichteln

| Feature | Details |
| --- | --- |
| Gruppen anlegen | Name, optionales Budget, optionaler Termin. Teilnehmer:innen vorab eintragen oder einfach per Link selbst beitreten lassen |
| Beitreten per Link | Ein Einladungslink pro Gruppe, kein Konto nötig. Einen vorgegebenen Namen bestätigen oder direkt einen eigenen Namen eintragen |
| Ausschlüsse | Vor dem Losen festlegen, welche zwei Personen nicht einander zugelost werden sollen (z. B. Partner) |
| Auslosung | Zufällige Zuordnung ohne Selbstzuordnung; Teilnehmerliste und Ausschlüsse sind danach festgeschrieben |
| Zuordnung & Wunschliste | Nach dem Losen sieht jede:r ausschließlich die eigene Zuordnung; eigene Wunschliste anlegen, bearbeiten und löschen – auch nach dem Losen |
| Persönlicher Zugang | Dauerhafter, jederzeit abrufbarer persönlicher Link statt Konto; "Zugang zurücksetzen" vor dem Losen für vergessene Links |
| Geheimhaltung | Weder die Organisator:in noch andere Teilnehmer:innen können eine fremde Zuordnung einsehen – technisch über Datenbankrechte abgesichert, nicht nur über die Oberfläche |

**Umgesetzt:** Gruppen anlegen und verwalten, Beitreten über einen vorgegebenen oder
frei gewählten Namen, Ausschlusspaare, zufällige Auslosung, eigene Wunschliste
(anlegen/bearbeiten/löschen, auch nach dem Losen), persönlicher Zugang per Link statt
Konto, Zugang vor dem Losen zurücksetzbar, Geheimhaltung der Zuordnung technisch
abgesichert (keine Datenbankrechte für Organisator:in/andere Teilnehmer:innen auf die
Zuordnungstabelle, nur geprüfte Server-Funktionen).

**Noch offen:** Kein Bestätigungsschritt beim freien Eintragen eines eigenen Namens
(ein Tippfehler legt sofort einen festen Namen an); selbst eingetragene
Teilnehmer:innen sind in der Organisator:innen-Ansicht nicht gekennzeichnet; kein
Versand des persönlichen Links per E-Mail (nur über das Cookie bzw. einen manuell
gespeicherten Link); die Auslosung läuft nicht als eine einzelne Datenbanktransaktion.

### Einstellungen

| Feature | Details |
| --- | --- |
| Eigene Seite | Auf großen Bildschirmen über das Symbol im Header erreichbar, auf Mobilgeräten über einen eigenen Tab in der unteren Navigation. |
| Erinnerungen | Geburtstagserinnerungen am Monatsersten und Weihnachts-Status am 1. November, 1. Dezember und 15. Dezember. Beide Mail-Typen lassen sich kontoweit einzeln umschalten. Über „In Erinnerungen einschließen“ lässt sich eine Person aus beiden ausschließen. |
| Bewegung reduzieren | Erzwingt reduzierte Animationen unabhängig von der Betriebssystem-Einstellung ([#209](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/209)) |

### Sonstiges

| Feature | Details |
| --- | --- |
| Dark-/Light-Mode | Sechs wählbare Farbpaletten. Die iOS-Statusleiste übernimmt die Theme-Farbe ([#208](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/208)) |
| Admin-Account | Konten-Übersicht mit Lösch-Funktion, über die Einstellungsseite erreichbar, nur für als Admin markierte Konten sichtbar ([#90](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/90)) |
| Rechtliches | Datenschutzerklärung vorhanden. Im Impressum fehlen die Angaben zur verantwortlichen Stelle. |
| Responsive | Desktop, Tablet, Mobile |

## Stand des Projekts

Der MVP (IM-4.1) ist umgesetzt. Aus den folgenden Ausbaustufen sind unter anderem
E-Mail-Erinnerungen, Bild-Upload, automatische Linkvorschau und Wichteln verfügbar.
Bild-Upload, Linkvorschau und Wichteln sind bereits in `main` gemergt. Die
zugehörigen Issues sind auf GitHub noch offen.
([#95](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/95),
[#223](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/223),
[#178](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/178))

### Offene Punkte

| Bereich | Was noch fehlt |
| --- | --- |
| Eigene Anlässe | Eigene Anlässe mit Datum anlegen. Aktuell stehen Geburtstag und Weihnachten als feste Anlässe zur Verfügung. ([#93](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/93), [#199](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/199)) |
| Gesamtliste | Eine personenübergreifende Liste. Der Navigationseintrag ist deaktiviert. |
| Aufgaben | Eine Checkliste für offene Aufgaben zu Geschenkideen. ([#94](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/94)) |
| Ideenvorschläge | Regelbasierte Vorschläge aus früheren Geschenken. Auf der Personenseite gibt es dafür einen Platzhalter. ([#85](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/85)) |
| Wichteln (Feinschliff) | Siehe "Noch offen" im Abschnitt [Wichteln](#wichteln) oben – die Grundfunktion steht, ein paar kleinere Punkte sind bewusst zurückgestellt. ([#178](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/178)) |
| Impressum | Name, Anschrift und Kontaktmöglichkeit der verantwortlichen Stelle ergänzen. |

Die [Änderungshistorie](CHANGELOG.md) listet gemergte Änderungen. Die
[GitHub-Meilensteine](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/milestones)
zeigen den Stand der Projekttickets.

## Qualitätssicherung

GitHub Actions führt bei Pull Requests gegen `main` ESLint, Vitest, einen
Produktionsbuild, einen Abhängigkeitsaudit, CodeQL und inkrementelle Mutationstests
mit Stryker aus. Codacy ergänzt die automatisierten PR-Prüfungen.

## Stack

- [Next.js](https://nextjs.org) (TypeScript, App Router, Server Actions) – Frontend + Backend
- [Tailwind CSS](https://tailwindcss.com) – Styling
- [Supabase](https://supabase.com) – PostgreSQL, Authentifizierung, Row Level Security und Storage für hochgeladene Bilder
- [Resend](https://resend.com) – Versand der Geburtstagserinnerungen und Weihnachts-Statusübersichten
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
