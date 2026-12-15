# Datenbank-Schema

Dokumentiert das Schema aus den Migrationen in [`supabase/migrations/`](../supabase/migrations/) (15 Dateien, von `20261022200000_initial_schema.sql` bis `20261213130000_account_deletion_storage_guard.sql`; Reihenfolge siehe Abschnitt 7). Diese Datei ist als Grundlage für die technische Dokumentation (MS 3/MS 4) gedacht: sie erklärt nicht nur *was* angelegt wurde, sondern auch *warum*.

## 1. Überblick

Sechs Tabellen pro Nutzer:in (direkt oder über eine Elterntabelle über `user_id` an `auth.users` gebunden, von Supabase Auth verwaltet), plus eine siebte ohne Nutzer:innen-Bezug für das Rate-Limiting (QA5):

- **people** – Personen, denen Geschenke gemacht werden
- **occasions** – Anlässe (Weihnachten, Geburtstag, frei erstellbar)
- **gifts** – Geschenkideen *und* bereits gegebene Geschenke (ein Datensatz durchläuft beide Zustände)
- **gift_tasks** – abhakbare Aufgaben je Geschenkidee (A4, #94)
- **shared_links** – ein per Link geteilter Satz Personen (A10)
- **shared_link_people** – welche Personen ein Link zeigt (n:m)
- **rate_limit_attempts** – zählt Versuche je Aktion und Kennung (E-Mail oder Token), bewusst ohne `user_id` (QA5)

```mermaid
erDiagram
    auth_users ||--o{ people : "besitzt"
    auth_users ||--o{ occasions : "besitzt"
    auth_users ||--o{ gifts : "besitzt"
    auth_users ||--o{ shared_links : "besitzt"
    gifts ||--o{ gift_tasks : "enthält"
    people ||--o{ gifts : "erhält"
    occasions ||--o{ gifts : "gehört zu"
    shared_links ||--o{ shared_link_people : "zeigt"
    people ||--o{ shared_link_people : "wird gezeigt in"

    people {
        uuid id PK
        uuid user_id FK
        text name
        smallint birthday_day
        smallint birthday_month
        smallint birthday_year
        text_array interests
        text notes
        boolean reminders_enabled
    }
    occasions {
        uuid id PK
        uuid user_id FK
        text name
    }
    gifts {
        uuid id PK
        uuid user_id FK
        uuid person_id FK
        uuid occasion_id FK
        text title
        text status
        date gift_date
        text purchased_by
    }
    gift_tasks {
        uuid id PK
        uuid user_id FK
        uuid gift_id FK
        text title
        boolean done
    }
    shared_links {
        uuid id PK
        uuid user_id FK
        uuid token
    }
    shared_link_people {
        uuid shared_link_id FK
        uuid person_id FK
    }
    rate_limit_attempts {
        uuid id PK
        text action
        text identifier
    }
```

`rate_limit_attempts` hat bewusst keine Beziehung im Diagramm - sie zählt Versuche je Aktion und Kennung (E-Mail-Adresse oder Token), unabhängig von einem bestehenden Konto.

## 2. Entitäten im Detail

### `people`

| Spalte | Typ | Beschreibung |
| --- | --- | --- |
| `id` | uuid | Primärschlüssel |
| `user_id` | uuid | Besitzer:in (FK auf `auth.users`) |
| `name` | text | Name der Person |
| `birthday_day` / `birthday_month` | smallint | Tag/Monat des Geburtstags, zusammen Pflicht sobald einer gesetzt wird |
| `birthday_year` | smallint | Geburtsjahr, optional (Datensparsamkeit, A1/QA7) |
| `interests` | text[] | Interessen als freie Tags, Grundlage für Vorschläge (A12) |
| `notes` | text | Freitext, "weitere Infos zur Person" |
| `reminders_enabled` | boolean | Ob die Person in E-Mail-Erinnerungen (A6/A7) auftaucht; Default `true`, damit sich für bestehende Personen nichts automatisch ändert |
| `created_at` / `updated_at` | timestamptz | Zeitstempel |

**Entscheidung Geburtstag:** `date` kann kein "Jahr optional" abbilden (ein SQL-`date` braucht immer ein Jahr). Deshalb drei Spalten statt einer; `birthday_day`/`birthday_month` sind über einen Check-Constraint an eine gemeinsame Pflicht gekoppelt (beide gesetzt oder beide `null`), `birthday_year` bleibt unabhängig nullable.

### `occasions`

| Spalte | Typ | Beschreibung |
| --- | --- | --- |
| `id` | uuid | Primärschlüssel |
| `user_id` | uuid | Besitzer:in |
| `name` | text | z. B. "Weihnachten", "Geburtstag", oder frei benannt |
| `recurring_day` / `recurring_month` | smallint | Wiederkehrendes Tag/Monat-Datum eines eigenen Anlasses (#93, #199), z. B. für "Muttertag" |

Jeder Name ist je Nutzer:in nur einmal erlaubt (`unique (user_id, name)`).

**Entscheidung:** Anlässe sind pro Nutzer:in global (nicht pro Person), weil "Weihnachten" für alle Personen gleichzeitig gilt. "Weihnachten" und "Geburtstag" werden automatisch bei Registrierung angelegt (siehe Abschnitt 4), zusätzliche Anlässe kann man frei hinzufügen.

**`recurring_day`/`recurring_month` (#93, #199):** Tag eines wiederkehrenden Datums (1-31), z. B. fuer eigene Anlaesse wie "Muttertag". NULL bei "Weihnachten"/"Geburtstag" (eigene feste Logik) und bei Altlasten ohne Datum. Zusammen mit recurring_month Pflicht, sobald ein eigener Anlass ueber die App angelegt wird. Monat des wiederkehrenden Datums (1-12), siehe recurring_day.

### `gifts`

| Spalte | Typ | Beschreibung |
| --- | --- | --- |
| `id` | uuid | Primärschlüssel |
| `user_id` | uuid | Besitzer:in |
| `person_id` | uuid | Für wen (FK `people`) |
| `occasion_id` | uuid | Zu welchem Anlass (FK `occasions`, nullable) |
| `title` | text | Kurzbezeichnung der Idee/des Geschenks |
| `description` | text | Freitext-Notiz |
| `link` | text | Link zur Idee (z. B. Produktseite) |
| `image_url` | text | Öffentliche URL des Bilds im Storage-Bucket `gift-images` (siehe Abschnitt 3) |
| `link_preview_url` | text | Automatisch ermitteltes Vorschaubild (`og:image`) der Link-Seite, nur Hotlink (#223) |
| `status` | text | `idea` (= "offen") \| `purchased` (= "besorgt") \| `given` (= "überreicht", Stufe 2/A9) |
| `purchased_by` | text | Freiwillige Namensangabe, wer die Idee über die geteilte Ansicht als besorgt markiert hat (Migration `20261122000000`), nullable |
| `gift_date` | date | Datum (geplant oder tatsächlich überreicht) |

**`link_preview_url` (#223):** Wird beim Speichern einer Idee serverseitig SSRF-geschützt ermittelt (nur beim Anlegen/Ändern des Links, nicht bei jedem Seitenaufruf) – gespeichert wird ausschließlich die gefundene Bild-URL der fremden Seite, nie das Bild selbst (reiner Hotlink, kein Download/keine Kopie). Details zum SSRF-Schutz (DNS-Auflösung + Sperren privater IP-Bereiche, manuelles Prüfen jedes Redirects, Timeout, Größenlimit) siehe `src/lib/link-preview.ts`. Anzeige-Priorität bei der Idee: eigenes hochgeladenes Bild (`image_url`) > diese automatische Vorschau > Platzhalter.

**Entscheidung:** Eine Tabelle statt getrennter Tabellen für "Ideen" und "Geschenke". Begründung: laut Themenbeschreibung soll eine Idee einfach in ein Geschenk "umwandelbar" sein – mit einer gemeinsamen Tabelle ist das ein reines Update (`status` ändern, `occasion_id`/`gift_date` setzen) statt eines Datensatz-Transfers zwischen zwei Tabellen. Das vereinfacht auch die geforderte "gemeinsame Ansicht: vergangene Geschenke + Ideen je Person" – ein einziges `select ... where person_id = ...` liefert beides, gefiltert über `status`.

**`open_tasks` (Freitext) wurde wieder entfernt:** A4 verlangt für Stufe 3 eine *strukturierte, abhakbare* Aufgabenliste, kein Freitextfeld. Umgesetzt als eigene Tabelle `gift_tasks` (#94), siehe unten.

### `gift_tasks`

Migration: [`supabase/migrations/20261212120000_gift_tasks.sql`](../supabase/migrations/20261212120000_gift_tasks.sql).

| Spalte | Typ | Beschreibung |
| --- | --- | --- |
| `id` | uuid | Primärschlüssel |
| `user_id` | uuid | Besitzer:in |
| `gift_id` | uuid | Zu welcher Idee (FK `gifts`, `on delete cascade`) |
| `title` | text | Aufgabe, 1 bis 200 Zeichen |
| `done` | boolean | Erledigt ja/nein, Standard `false` |
| `created_at` | timestamptz | Reihenfolge der Liste (älteste oben) |

**Entscheidung:** Eine Zeile je Aufgabe statt einer Liste in `gifts`. Einzelne Aufgaben lassen sich so unabhängig abhaken und löschen, ohne dass sich schnelle Klicks gegenseitig überschreiben. RLS wie bei `gifts`; die Insert-Policy prüft zusätzlich, dass die Idee der/dem Nutzer:in gehört, damit niemand Aufgaben an fremde Ideen hängen kann.

### `shared_links` / `shared_link_people`

| Tabelle | Spalte | Typ | Beschreibung |
| --- | --- | --- | --- |
| `shared_links` | `id` | uuid | Primärschlüssel |
| `shared_links` | `user_id` | uuid | Besitzer:in |
| `shared_links` | `token` | uuid | Nicht erratbarer öffentlicher Teil der URL (`/teilen/<token>`) |
| `shared_link_people` | `shared_link_id` | uuid | FK auf `shared_links` |
| `shared_link_people` | `person_id` | uuid | FK auf `people` |

**Entscheidung:** Ein Link kann laut Wireframe mehrere Personen zeigen, und man kann mehrere Links gleichzeitig haben (einzeln widerrufbar) – deshalb zwei Tabellen (1 Link : n Personen) statt eines einzelnen `share_token` pro Person. "Widerrufen" = Zeile in `shared_links` löschen (Cascade löscht die Zuordnungen mit).

**Zugriff ohne Login:** Läuft bewusst nicht über RLS (siehe Abschnitt 3), sondern über eine serverseitige Route mit dem Service-Role-Key, die den Token explizit prüft und nur die zugeordneten Personen/Ideen zurückgibt.

### `rate_limit_attempts`

| Spalte | Typ | Beschreibung |
| --- | --- | --- |
| `id` | uuid | Primärschlüssel |
| `action` | text | `login` \| `register` \| `reset` \| `shared-status-toggle` \| `wichteln-claim` \| `wichteln-wish` (Typ `RateLimitAction` in `src/lib/rate-limit.ts`) |
| `identifier` | text | Bei `login`/`register`/`reset` die E-Mail-Adresse (klein geschrieben); bei `shared-status-toggle` der Freigabe-Token, bei `wichteln-claim`/`wichteln-wish` der Einladungs- bzw. Claim-Token (dort gibt es kein Konto, über das man zählen könnte) |
| `created_at` | timestamptz | Zeitpunkt des Versuchs |

**Entscheidung (QA5 – "begrenzte Versuche bei Login, Registrierung und Reset"):** Zählt Login-, Registrierungs- und Reset-Versuche je E-Mail in einem 15-Minuten-Fenster (max. 5), ab dem sechsten Versuch wird blockiert. Bei der Passwort-Zurücksetzung zählt jeder Versuch; bei Login zählen nur fehlgeschlagene Versuche (ein erfolgreicher Login darf nie selbst dazu führen, dass man ausgesperrt wird); bei der Registrierung zählt jeder Versuch, weil jeder `signUp()`-Aufruf eine Bestätigungs-Mail auslöst und wiederholte Versuche für dieselbe Adresse sonst Supabases eigenes Mail-Ratenlimit treffen würden (genau das Problem, das uns beim Live-Testen mehrfach ausgebremst hat). Alte Zeilen (älter als 24 h) werden bei jedem neuen Eintrag mit aufgeräumt, statt einen eigenen Cron-Job dafür zu brauchen. Für die Aktionen ohne Konto gilt ein höheres Limit im gleichen 15-Minuten-Fenster: 20 Versuche für `wichteln-claim`, 30 für `wichteln-wish` und `shared-status-toggle` (statt 5).

**Zugriff:** Läuft vor dem Login, also ohne `auth.uid()` – RLS ist aktiviert, aber bewusst ohne Policies (Default-Deny), nur der serverseitige Service-Role-Client (`src/lib/rate-limit.ts`) kommt dran.

**Funktionen:** Zählen und Reservieren passiert atomar in `check_and_record_rate_limit(p_action, p_identifier, p_window_minutes, p_max_attempts)` (Migration `20261030140000`; ein Advisory Lock je Aktion+Kennung verhindert Race Conditions zwischen parallelen Anfragen). `release_rate_limit_attempt(p_attempt_id)` macht eine Reservierung rückgängig, z. B. nach erfolgreichem Login. Beide sind `security definer`; die Migration `20261213100000_restrict_function_execute.sql` entzieht `public`, `anon` und `authenticated` das `EXECUTE`-Recht, nur `service_role` darf sie aufrufen (sonst hätte man über `/rest/v1/rpc/...` fremde Limits verbrauchen können). Dieselbe Migration entzieht auch `handle_new_user()` das Recht und setzt für `set_updated_at()` einen festen `search_path`.

## 3. Sicherheitskonzept: Row Level Security (RLS)

Alle sechs nutzer:innen-gebundenen Tabellen aus Abschnitt 2 (`people`, `occasions`, `gifts`, `gift_tasks`, `shared_links`, `shared_link_people`) und `wichtel_groups` haben RLS aktiviert. `people`, `occasions`, `gifts`, `gift_tasks` und `wichtel_groups` haben Policies der Form `auth.uid() = user_id` für select/insert/update/delete. `shared_links` und `shared_link_people` haben select/insert/delete-Policies (bei `shared_link_people` über einen Join auf `shared_links.user_id`), aber keine update-Policy. `rate_limit_attempts` und die vier übrigen Wichtel-Tabellen haben RLS ohne Policies (siehe oben und Abschnitt 8). Das bedeutet konkret:

- Bei `gifts` prüfen die insert- und update-Policy zusätzlich, dass `person_id` und `occasion_id` der eigenen Nutzer:in gehören (Migration `20261213110000`), damit keine Ideen an fremde Personen oder Anlässe gehängt werden können.
- Die Datenbank selbst erzwingt die Trennung der Nutzer:innen-Daten – nicht nur der Anwendungscode.
- Bei regulären authentifizierten Datenbankzugriffen greifen die Policies auch bei fehlenden Anwendungsfiltern. Der Service-Role-Client umgeht RLS; dort muss die Anwendung die Berechtigung selbst prüfen.
- Relevant für die Qualitätsplanung (MS 3, "Maßnahmen zur Berücksichtigung von IT-Sicherheit und Datenschutz") – RLS ist die von Supabase empfohlene Standard-Absicherung für genau dieses Szenario (mehrere Nutzer:innen, gemeinsame Tabellen).

**Storage-Bucket `gift-images` (A8, Stufe 3, #95):** `public = true`, damit einzelne Bilder per `<img src>` auch auf der Teilen-Seite ohne Login sichtbar sind (siehe `shared_links` oben) – der öffentliche Download-Endpunkt eines public-Buckets umgeht RLS für genau diesen Einzelabruf vollständig, braucht also keine eigene SELECT-Policy. Eine solche Policy würde zusätzlich erlauben, den ganzen Bucket per `list()` aufzulisten (Review-Fund, siehe Migration `20261127093000`) – deshalb ist SELECT auf `storage.objects` bewusst auf eingeloggte Nutzer:innen und den eigenen Pfad-Präfix beschränkt (nötig z. B. für `upsert: true` beim erneuten Hochladen eines eigenen Bilds). Schreiben/Ändern/Löschen laufen ebenso über RLS-Policies, analog zu den Tabellen-Policies oben: `auth.uid() = (storage.foldername(name))[1]`, also nur innerhalb des eigenen Pfad-Präfixes `{user_id}/...`. Pfadschema je Bild: `{user_id}/{gift_id}` (keine Dateiendung, Content-Type kommt beim Upload explizit mit) – ein erneuter Upload überschreibt denselben Pfad, es gibt also nie mehr als eine Datei pro Idee.

**Kontolöschung (#262):** Die zusätzliche Tabelle `account_deletion_pending` enthält nur die UUID eines zur Löschung bestätigten Kontos (FK mit `on delete cascade`, RLS ohne Policies; nur der Service-Client verwaltet sie). Die Migration `20261213130000_account_deletion_storage_guard.sql` ergänzt Insert-/Update-Storage-Policies um `gift_image_upload_allowed()`, die den aktuellen Auth-Bestand und den Marker prüft. Neue reguläre Uploads werden während der Löschung sowie mit alten JWTs nach der Löschung blockiert. Die Admin-Aktion prüft die Konto-ID und bereinigt den Ordner vor und nach dem Löschen des Auth-Kontos. Bereits autorisierte Uploads können über die getrennten API-Aufrufe hinauslaufen; Details und Wiederholung bei Fehlern siehe [Auth-Flow](auth-flow.md).

Zugriff über den **Publishable Key** (clientseitig; in `.env.example` und im Code heißt die Variable `NEXT_PUBLIC_SUPABASE_ANON_KEY`) ist damit sicher, weil RLS greift. Der **Secret Key** (umgeht RLS vollständig) wird ausschließlich serverseitig verwendet: für die öffentliche Teilen-Route (siehe `shared_links` oben), für das Rate-Limit bei Anmeldung, Registrierung, Passwort-Reset, Abhaken und Wichteln, für die Cron-Jobs sowie für Admin- und Wichtel-Verwaltung. Für die Teilen-Route gilt: RLS kann "gehört dieser Token zu dieser Zeile" für anonyme, nicht eingeloggte Zugriffe nicht sauber abbilden, ohne den Token clientseitig als Session-Variable zu übergeben. Der Token selbst ist dabei das Zugriffsrecht (nicht erratbar, 122 Bit Zufall), die Route prüft ihn explizit und gibt gezielt nur die zugeordneten Personen/Ideen zurück.

**Setup:** Der Secret Key muss als `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` (lokal) und in den Vercel-Umgebungsvariablen (alle drei Umgebungen) hinterlegt werden – zu finden im Supabase-Dashboard unter Project Settings → API → `service_role`-Key. Die Variable ist **Pflicht**: Ohne sie schlagen Anmeldung, Registrierung, Passwort-Reset, Wichteln, Admin-Bereich, alle Cron-Jobs und die Teilen-Route (`/teilen/<token>`) fehl. Das Rate-Limit (`src/lib/rate-limit.ts`) bricht bei Fehlern bewusst „fail closed" ab, blockiert also lieber als durchzulassen. Nur Seiten, die ausschließlich den Publishable Key nutzen (eingeloggte Datenansichten), laufen weiter.

**Session-Cookie (QA5 – "Sitzungs-Cookie mit HttpOnly, Secure und SameSite"):** `src/lib/supabase/server.ts` setzt `cookieOptions: { httpOnly: true, secure: true }` explizit. `@supabase/ssr` setzt standardmäßig `httpOnly: false` (für den Browser-Client gedacht, der clientseitig per JavaScript auf die Session zugreifen soll) – dieses Projekt nutzt den Browser-Client aber nirgends, jede Auth-Aktion läuft über Server Actions, daher ist HttpOnly hier sicher und sinnvoll. `sameSite: "lax"` ist bereits der Default und schützt vor CSRF, ohne externe Navigation (z. B. E-Mail-Bestätigungslinks) zu blockieren – Next.js' Server Actions prüfen zusätzlich automatisch den `Origin`-Header gegen den `Host`-Header (CSRF-Schutz ohne eigenen Code).

## 4. Automatisierung (Trigger)

Zwei Trigger-Funktionen (`set_updated_at` hängt an drei Tabellen, `handle_new_user` an `auth.users`):

1. `set_updated_at` – setzt `updated_at` automatisch bei jedem Update (auf `people`, `gifts` und, über `wichtel_groups_set_updated_at`, auf `wichtel_groups`), damit das nie vergessen wird.
2. `handle_new_user` – legt bei jeder neuen Registrierung (`auth.users`-Insert) automatisch die Anlässe "Weihnachten" und "Geburtstag" für diese:n Nutzer:in an (Trigger `on_auth_user_created`).

## 5. Abdeckung der funktionalen Anforderungen

| Anforderung (aus der Themenbeschreibung) | Umsetzung im Schema |
| --- | --- |
| Personen mit Geburtstag (Jahr optional), Tags, Notiz (A1) | `people.birthday_day/_month/_year`, `people.interests`, `people.notes` |
| Dokumentation vergangener Geschenke je Person (A2, Stufe 2) | `gifts` mit `status = 'given'`, gefiltert nach `person_id` |
| Feste + frei erstellbare Anlässe (A3) | `occasions`, automatisch vorbelegt + frei erweiterbar |
| Geschenkideen mit Anlass + Status (A4, MVP-Teil) | `gifts.occasion_id`, `gifts.status` |
| Abhakbare Aufgaben je Idee (A4, Stufe 3) | `gift_tasks` (eine Zeile je Aufgabe, `done`-Flag) |
| Gemeinsame Ansicht Geschenke + Ideen je Person (A5) | ein `gifts`-Select nach `person_id`, `status` unterscheidet |
| Schnelles Speichern Text + Link (A8, MVP-Teil) | `gifts.title`, `gifts.link` |
| Bild-Upload (A8, Stufe 3) | `gifts.image_url` + Storage-Bucket `gift-images` (öffentlich lesbar, RLS auf eigene `user_id`) |
| Umwandlung Idee → Geschenk (A9, Stufe 2) | Update von `status`, `occasion_id`, `gift_date` |
| Teilen von Geschenkideen per Link, mehrere Personen/Links (A10, MVP) | `shared_links`, `shared_link_people` |
| Automatische Erinnerungen (A6/A7, Stufe 2) | Pro-Person-Schalter `people.reminders_enabled` (boolean, Default `true`); der Versand selbst läuft über den geplanten Cron Job (Vercel) + Query auf `people.birthday_*`/`occasions` |
| Automatische Generierung weiterer Ideen (A12, Stufe 3) | Keine eigene Tabelle: regelbasierte Vorschläge aus `people.interests` und den vorhandenen `gifts` (siehe Abschnitt 6) |
| Begrenzte Versuche bei Login, Registrierung und Reset (QA5, MVP) | `rate_limit_attempts` mit den Aktionen `login`, `register` und `reset` |

## 6. Umsetzung ohne zusätzliche Tabelle

- **Automatische Ideen-Generierung (A12, Stufe 3):** Regelbasierte Vorschläge aus Interessen, früheren Geschenken und Ideen (`src/lib/gift-suggestions.ts`, #256/#257). Es werden bis zu fünf passende Ideen vorgeschlagen; eine eigene Tabelle ist nicht erforderlich. Bewusst ohne KI-Anbindung (RB7); KI-Ausblick in #255.

## 7. Migrationen anwenden

Da noch keine Supabase-CLI im Projekt eingerichtet ist, läuft es manuell über das Dashboard. Die folgenden Schritte in einem neuen, leeren Projekt ausführen. In bestehenden Projekten zuerst die bereits angewendeten Migrationen abgleichen und nur die noch fehlenden Migrationen in Dateireihenfolge anwenden; nicht blind alle SQL-Dateien erneut ausführen.

1. Supabase-Dashboard öffnen → eigenes Projekt → **SQL Editor** (linke Sidebar)
2. "New query"
3. Inhalt aller Migrationsdateien aus `supabase/migrations/` **in Reihenfolge des Datums im Dateinamen** komplett einfügen (von `20261022200000_initial_schema.sql` bis `20261213130000_account_deletion_storage_guard.sql`, aktuell 15 Dateien) und jeweils ausführen
4. **Run** klicken
5. Kontrolle: unter **Table Editor** sollten jetzt `people`, `occasions`, `gifts`, `gift_tasks`, `shared_links`, `shared_link_people`, `rate_limit_attempts`, `account_deletion_pending` und die fünf `wichtel_*`-Tabellen auftauchen; unter **Storage** der Bucket `gift-images`

Die Datei ist bewusst im Supabase-CLI-Namensformat (`YYYYMMDDHHMMSS_name.sql`) benannt – falls später die CLI eingerichtet wird, kann sie 1:1 mit `supabase db push` übernommen werden, ohne etwas umbenennen zu müssen.

## 8. Wichteln

Migration: [`supabase/migrations/20261129120000_wichteln_schema.sql`](../supabase/migrations/20261129120000_wichteln_schema.sql). Fünf Tabellen für eine Wichtel-Runde (Konzept: [`docs/superpowers/specs/2026-11-29-wichteln-design.md`](superpowers/specs/2026-11-29-wichteln-design.md)). Eigene Tabellen statt einer Wiederverwendung von `gifts`, weil `gifts` an `people`/`occasions` und deren Status-Lebenszyklus gekoppelt ist, den Wichtel-Wünsche nicht brauchen.

```mermaid
erDiagram
    auth_users ||--o{ wichtel_groups : "organisiert"
    wichtel_groups ||--o{ wichtel_participants : "hat"
    wichtel_groups ||--o{ wichtel_exclusions : "hat"
    wichtel_groups ||--o{ wichtel_assignments : "hat"
    wichtel_participants ||--o{ wichtel_exclusions : "A oder B"
    wichtel_participants ||--o{ wichtel_assignments : "schenkt (giver)"
    wichtel_participants ||--o{ wichtel_assignments : "beschenkt (receiver)"
    wichtel_participants ||--o{ wichtel_wishes : "wünscht"

    wichtel_groups {
        uuid id PK
        uuid user_id FK
        text name
        text budget
        date event_date
        uuid invite_token
        timestamptz drawn_at
    }
    wichtel_participants {
        uuid id PK
        uuid group_id FK
        text name
        uuid claim_token
        timestamptz claimed_at
    }
    wichtel_exclusions {
        uuid id PK
        uuid group_id FK
        uuid participant_a_id FK
        uuid participant_b_id FK
    }
    wichtel_assignments {
        uuid id PK
        uuid group_id FK
        uuid giver_id FK
        uuid receiver_id FK
    }
    wichtel_wishes {
        uuid id PK
        uuid participant_id FK
        text title
        text link
    }
```

| Tabelle | Zweck |
| --- | --- |
| `wichtel_groups` | Eine Runde, angelegt von einer Organisator:in (`user_id`). `invite_token` ist der Gruppen-Link, `drawn_at` markiert die Auslosung. |
| `wichtel_participants` | Teilnehmende Personen. `name` ist innerhalb der Gruppe eindeutig; `claim_token` ist `NULL`, bis die Person ihren Namen bestätigt. |
| `wichtel_exclusions` | Paare, die sich nicht gegenseitig beschenken sollen. |
| `wichtel_assignments` | Ergebnis der Auslosung (`giver_id` beschenkt `receiver_id`). Jede Person kommt je einmal als Schenkende und einmal als Beschenkte vor. |
| `wichtel_wishes` | Wunschliste einer Teilnehmenden Person. |

**Bewusste Ausnahme von der RLS-Regel:** Sonst gilt überall "jede Tabelle ist per RLS auf `user_id` beschränkt". Bei den vier Tabellen `wichtel_participants`, `wichtel_exclusions`, `wichtel_assignments` und `wichtel_wishes` weicht das bewusst ab: RLS ist aktiviert, es gibt aber **keine** Policy für `authenticated`. Auch die Organisator:in greift darauf nur über Server Actions mit dem Service-Role-Client zu, die selbst prüfen, ob die Gruppe ihr gehört. Damit gilt die Zusage "niemand sieht fremde Zuordnungen" auch dann technisch, wenn die Admin-Oberfläche einen Fehler hat. Nur `wichtel_groups` hat die üblichen vier `auth.uid() = user_id`-Policies. Details: [Design-Dokument](superpowers/specs/2026-11-29-wichteln-design.md), Abschnitt "RLS / Zugriff im Detail".
