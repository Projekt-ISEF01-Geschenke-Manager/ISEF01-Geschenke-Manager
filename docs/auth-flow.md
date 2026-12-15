# Authentifizierung (Registrierung, Login, E-Mail-Bestätigung)

Dokumentiert, wie Login/Registrierung technisch funktionieren – als Grundlage für die technische Dokumentation (MS 4) und damit nachvollziehbar ist, warum der Code so aussieht, wie er aussieht.

## 1. Überblick

Authentifizierung läuft komplett über **Supabase Auth**, nicht über selbst geschriebenen Passwort-Code (siehe Begründung in der Projektkonfiguration, Abschnitt "Lösungsansatz"). Next.js spricht Supabase über `@supabase/ssr` an, das die Session in Cookies hält – dadurch funktioniert der Login sowohl in Server Components als auch in Route Handlern.

## 2. Beteiligte Dateien

| Datei | Zweck |
| --- | --- |
| `src/lib/supabase/client.ts` | Browser-Client-Hilfsfunktion (derzeit nicht im produktiven Auth-Ablauf genutzt) |
| `src/lib/supabase/server.ts` | Supabase-Client für Server Components/Actions (liest/schreibt Cookies) |
| `src/proxy.ts` | Hält die Session bei jedem Request aktuell (Next.js "Proxy", früher "Middleware") |
| `src/lib/supabase/service.ts` | Service-Role-Client (umgeht RLS): Rate-Limit, Admin, Cron-Jobs, Wichteln, Teilen-Route |
| `src/lib/rate-limit.ts` | Begrenzte Versuche (QA5) für Login, Registrierung und Passwort-Reset, siehe `database-schema.md` |
| `src/app/actions/auth.ts` | Alle Auth-Server-Actions: `login`, `signup`, `signout`, `requestPasswordReset`, `setNewPassword`, `resendConfirmation` |
| `src/app/page.tsx` | Startseite mit Login-Formular (ruft `login`), `export const instant = false` |
| `src/app/register/page.tsx` | Registrierungsformular (ruft `signup`) |
| `src/app/register/check-email/page.tsx` | Hinweis-Seite nach erfolgreicher Registrierung |
| `src/app/passwort-vergessen/page.tsx` | Formular "Passwort vergessen" (ruft `requestPasswordReset`) |
| `src/app/konto/neues-passwort/page.tsx` | Neues Passwort setzen nach dem Link aus der Reset-Mail (ruft `setNewPassword`) |
| `src/app/auth/confirm/route.ts` | Ziel der Links aus den E-Mails (Registrierung `type=signup` und Passwort-Reset `type=recovery`) |
| `src/app/dashboard/page.tsx` | Geschützte Übersicht (Nachweis: Login funktioniert); Logout über `signout` in `src/app/actions/auth.ts` |
| `src/app/admin/page.tsx` | Admin-Bereich, nur für Konten mit `app_metadata.is_admin = true` |

## 3. Ablauf Registrierung → Bestätigung → eingeloggt

```mermaid
sequenceDiagram
    participant U as Nutzer:in (Browser)
    participant N as Next.js (Server Action)
    participant S as Supabase Auth

    U->>N: Formular absenden (Vorname, E-Mail, Passwort)
    N->>N: Rate-Limit "register" prüfen
    N->>S: auth.signUp()
    S-->>U: Bestätigungs-E-Mail
    N-->>U: Redirect auf /register/check-email

    U->>N: Klick auf Link in der E-Mail: /auth/confirm?token_hash=...&type=signup
    N->>S: auth.verifyOtp({token_hash, type})
    S-->>N: Session gültig
    N-->>U: Redirect auf /dashboard (eingeloggt)
```

**E-Mail-Versand:** Die Bestätigungs- und Reset-Mails verschickt Supabase Auth über einen eigenen SMTP-Zugang bei Resend (laut Dashboard-Abgleich vom 13.12.2026: Absender `erinnerung@mail.gift-wise.de`, Name "Giftwise"; Supabase-Dashboard unter Authentication → Emails → SMTP Settings). Diese Einstellung liegt außerhalb des Repositorys; sie ist von den per Code/Resend API versendeten Erinnerungs-Mails zu unterscheiden. Der Vorname aus dem Formular landet als `full_name` in den Nutzerdaten des Kontos.

**Wichtig:** Unser SSR-Ablauf erwartet einen Link auf `/auth/confirm` mit `token_hash` und `type`. Dazu muss die Supabase-E-Mail-Vorlage den Token-Hash (`{{ .TokenHash }}`) an diese Route übergeben; dort ruft der Server `verifyOtp` auf, speichert die Sitzung in Cookies und leitet anschließend weiter. Ein Standard-Verifizierungslink zu Supabase, der den Token bereits verbraucht oder eine Session im URL-Fragment liefert, ist nicht dasselbe. Fehlende, ungültige oder abgelaufene Tokens führen auf `/?error=...`. Das Dashboard-Setup der Redirect-URLs, Vorlagen und des SMTP-Servers steht im README unter „Setup“, Schritt 4. Siehe [Supabase-E-Mail-Vorlagen](https://supabase.com/docs/guides/auth/auth-email-templates).

### 3.1 Login

`login` (`src/app/actions/auth.ts`) prüft zuerst das Rate-Limit (Aktion `login`, je E-Mail: 5 Versuche in 15 Minuten) und ruft dann `signInWithPassword()` auf. Ein erfolgreicher Login gibt die Reservierung wieder frei, nur fehlgeschlagene Versuche zählen. Die Fehlermeldung ist bewusst neutral ("E-Mail oder Passwort ist falsch."), sie verrät nicht, ob die Adresse existiert. Bei Erfolg folgt der Redirect auf `/dashboard`. Falls eine Sitzung für ein noch unbestätigtes Konto besteht, zeigt die Übersicht ein Banner zum erneuten Versand über `resendConfirmation`. Ob eine Anmeldung vor Bestätigung möglich ist, hängt von der Supabase-Auth-Konfiguration ab.

### 3.2 Passwort vergessen

1. `/passwort-vergessen`: `requestPasswordReset` zählt jeden Versuch mit nichtleerer E-Mail-Adresse gegen das Rate-Limit (Aktion `reset`) und ruft, sofern nicht blockiert, `resetPasswordForEmail()` mit `redirectTo` auf `/auth/confirm` auf. Die normale Rückmeldung ist unabhängig davon, ob ein Konto existiert; bei erreichtem Rate-Limit erhält man eine Wartezeit-Meldung.
2. Die Reset-Mail muss auf `/auth/confirm?token_hash=...&type=recovery` führen. Die Route verifiziert das Token (`verifyOtp`), richtet damit eine Sitzung ein und leitet bei `type=recovery` auf `/konto/neues-passwort` weiter. Ohne sicheren `next`-Parameter bestimmt `type` das Standardziel. Der von der App gesetzte `redirectTo` enthält bewusst keinen Query-String, da dieser in der bisherigen Dashboard-Konfiguration nicht zuverlässig übertragen wurde. Ungültige oder abgelaufene Links führen auf `/?error=...`.
3. `/konto/neues-passwort`: `setNewPassword` verlangt mindestens 8 Zeichen und zwei gleiche Eingaben und setzt das Passwort mit `updateUser()`. Die Seite läuft in der eingeloggten Sitzung und hat deshalb kein eigenes Rate-Limit.

### 3.3 Admin-Konto

Der Admin-Bereich (`/admin`) ist nur für Konten mit `app_metadata.is_admin = true` zugänglich (`requireAdmin()` in `src/lib/supabase/server.ts`). Der Wert steht in `app_metadata`, nicht in `user_metadata`, weil Nutzer:innen `app_metadata` nicht selbst ändern können. Gesetzt wird er im Supabase-Dashboard (Authentication → Users → Raw App Meta Data). Alle anderen werden auf die Startseite weitergeleitet, egal ob eingeloggt oder nicht. Die Konto-Löschung steht in Abschnitt 6.

## 4. Next.js 16 "Cache Components" – warum `export const instant = false`

Next.js 16 versucht standardmäßig, möglichst viel einer Seite vorab zu rendern ("Static Shell"). Seiten, die `cookies()` lesen (jede Seite, die die Session prüft) oder `searchParams` auswerten (z. B. Fehlermeldungen nach einem Redirect), können das nicht – der Build bricht sonst mit einem Fehler ab ("uncached or runtime data during prerendering").

Next.js bietet dafür drei Lösungswege; wir nutzen aktuell den einfachsten (empfohlen für den Einstieg/die Migration laut Next.js-eigener Doku zu "Authentication with Cache Components"):

```ts
export const instant = false;
```

Das markiert die Seite als bewusst dynamisch/serverseitig gerendert. Gesetzt ist es unter anderem auf der Startseite mit dem Login-Formular (`src/app/page.tsx`), auf `/konto/neues-passwort`, `/admin`, `/teilen/[token]` und den Dashboard-Seiten (z. B. `dashboard`, `dashboard/einstellungen`, `dashboard/teilen`, `dashboard/wichteln`). Die Registrierungsseite setzt es nicht. Der fortgeschrittenere Weg (`<Suspense>` + `"use cache: private"`, siehe Next.js-Doku) würde die Navigation noch etwas beschleunigen, ist für den aktuellen Projektumfang aber nicht nötig.

## 5. Bekannte Einschränkung: E-Mail-Rate-Limits

Supabase Auth begrenzt den E-Mail-Versand pro Projekt. Mit dem eingebauten Maildienst gilt ein enges Limit; bei eigenem SMTP wie Resend lässt sich das Supabase-Limit im Dashboard konfigurieren. Zusätzlich gelten die Limits des SMTP-Anbieters und die anwendungsseitigen Rate-Limits aus Abschnitt 3. Ist das Versandlimit erreicht, meldet die Registrierungsseite „Zu viele Anfragen“. In Supabase kann die technische Ursache als „email rate limit exceeded“ erscheinen. Den aktuellen Produktionswert im Dashboard prüfen, siehe [Supabase Auth Rate Limits](https://supabase.com/docs/guides/auth/rate-limits). Relevant für:

- **Testen im Team:** Nicht in kurzer Folge viele Test-Accounts anlegen.
- **Live-Demo/Video (MS 5):** Vorher einmal kurz testen, ob das Limit gerade nicht ausgeschöpft ist, oder einen bereits bestätigten Test-Account vorbereiten.

## 6. Automatische Bereinigung unbestätigter Konten (ZA8, #89)

Ein täglicher Cron-Job (`src/app/api/cron/daily`, siehe #83) löscht Konten, deren E-Mail-Adresse 7 Tage nach der Registrierung noch nicht bestätigt wurde (`src/lib/cron/delete-unconfirmed-accounts.ts`). Dank `on delete cascade` auf allen `user_id`-Fremdschlüsseln (siehe `database-schema.md`) entfernt das Löschen des Auth-Kontos automatisch auch alle zugehörigen Personen/Anlässe/Ideen/Freigabe-Links. Bilder im Storage-Bucket `gift-images` (`{user_id}/…`) sind davon nicht betroffen. Der Cron für unbestätigte Konten räumt sie nicht auf, weil dort keine regulären Uploads möglich sind.

**Admin-Kontolöschung (#262):** Die Admin-Aktion validiert die UUID, bestätigt das Zielkonto und setzt einen Löschmarker (`account_deletion_pending`). Dieser sperrt neue authentifizierte Uploads über die Storage-Policies. Dann wird der Ordner vollständig über die Storage-API geleert; erst danach löscht die Auth-API das Konto. Bei vorherigem Fehler bleibt das Konto mit Marker bestehen, bis der Admin den Vorgang erneut ausführt. Nach erfolgreicher Auth-Löschung folgt ein weiterer Storage-Aufräumversuch. Scheitert dieser, meldet die Aktion ausdrücklich, dass das Konto schon gelöscht wurde und der Ordner manuell geprüft werden muss. Die Vorgänge sind nicht atomar: bereits autorisierte Uploads oder zuvor ausgestellte signierte Upload-URLs können nachlaufen (Giftwise erstellt keine signierten Upload-URLs). Supabase kann die Auth-Löschung ablehnen, solange das Konto noch Storage-Objekte besitzt. Bei direkter Löschung im Supabase-Dashboard zuerst den Storage-Ordner bereinigen; die App-Löschlogik wird dort nicht ausgeführt. Voraussetzung ist die Migration `20261213130000_account_deletion_storage_guard.sql`.

**Test-Accounts ausnehmen (#81):** Beim Anlegen eines Test-Accounts `app_metadata.is_test_account` auf `true` setzen (über die Supabase Admin API oder das Dashboard unter Authentication → Users → den Nutzer bearbeiten → "Raw App Meta Data"). Nur so markierte Konten werden von der automatischen Löschung ausgenommen.

## 7. Verifiziert (manuell, 2026-10-22)

- Registrierung mit gültiger Test-Adresse → Bestätigungs-Mail kommt an (Absender damals noch der Supabase-Standard `noreply@mail.app.supabase.io`; inzwischen läuft der Versand über Resend, siehe Abschnitt 3)
- Ungültige/bekannte Test-Domain (`@example.com`) → Supabase lehnt ab, Fehlermeldung wird korrekt angezeigt
- Rate Limit greift nach mehreren Registrierungen kurz hintereinander → Fehlermeldung wird korrekt angezeigt
- `npm run build` und `npm run lint` laufen ohne Fehler durch
- Damals noch **nicht** automatisiert getestet: der komplette Klick-Durchlauf bis `/dashboard` (durch eine Browser-Policy beim Testen blockiert) – die Redirect-Logik ist aber serverseitig über die Supabase-Antwort-Header verifiziert (`Location: http://localhost:3000/auth/confirm?...`). Empfehlung: einmal manuell im eigenen Browser durchklicken, um den letzten Schritt visuell zu bestätigen.
