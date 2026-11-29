# Wichtel-Funktion (Secret Santa) für Gruppen

Umsetzt: [#178](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/178)
(Wichtel-Funktion). Noch keinem Meilenstein/keiner Anforderung
zugeordnet — laut Issue eine zusätzliche Idee über den aktuellen
Projektumfang hinaus, die erst vom Team freigegeben werden muss, bevor
sie eingeplant wird.

## Intent

Mehrere Personen (z. B. eine Familie) sollen in einer Gruppe
zufällig einander als Schenker:in/Beschenkte:r zugelost werden. Jede:r
sieht ausschließlich die eigene Zuordnung und kann für sich selbst eine
Wunschliste pflegen, die nur die Person sieht, die sie beschenkt.

Das Issue selbst benennt den Grund, warum das aufwendiger ist als
bisherige Features: Die App ist komplett auf "eigene Personen, eigene
Daten" ausgelegt, jede Tabelle ist per RLS strikt auf den eigenen
Account beschränkt (`user_id = auth.uid()`). Wichteln braucht echte
Mehrbenutzer-Interaktion zwischen Leuten, die (bewusst, siehe unten)
keinen eigenen Account haben.

## Klärung gegenüber dem groben Entwurf im Issue

Das Issue schlägt `wichtel_participants(group_id, user_id, ...)` vor,
also Teilnehmer:innen mit eigenem Account. In der Konzeptklärung mit dem
Team wurde das bewusst verworfen: Registrierungszwang für alle
Familienmitglieder wäre genau die Reibung, die diese Funktion nicht
haben soll. Stattdessen: kein Account nötig, dafür ein Zugriffsmodell,
das das bestehende Teilen-Link-Muster (`shared_links`,
`createServiceClient`, `toggleGiftStatusViaSharedLink`) auf einen
zweiten Fall ausweitet, der zusätzlich zum Lesen auch anonymes
*Schreiben* braucht (eigene Wunschliste).

## Goals

- Eingeloggte Nutzer:in (Organisator:in) legt eine Wichtel-Gruppe an:
  Name, optional Termin, optional Budget-Hinweis.
- Organisator:in trägt die Namen der Teilnehmer:innen ein (Freitext,
  keine Accounts, keine E-Mail-Pflicht).
- Organisator:in kann optional einzelne Ausschlusspaare festlegen
  ("diese zwei nie gegeneinander loslosen") — einfache Paarliste, kein
  komplexes Beziehungsgeflecht.
- Organisator:in bekommt **einen** Gruppen-Link (wie der bestehende
  Teilen-Link) zum Verteilen (WhatsApp, Mail, …). Dieser Link selbst
  verrät nichts Persönliches.
- Wer den Gruppen-Link öffnet, sieht die Liste der eingetragenen Namen,
  wählt den eigenen aus und bestätigt ihn einmalig. **Erst in diesem
  Moment**, im eigenen Browser dieser Person, entsteht ihr persönlicher
  Zugang (Cookie + persönlicher Link als Fallback für ein anderes
  Gerät). Die Organisator:in bekommt diesen persönlichen Zugang nie zu
  Gesicht.
- Ein einmal bestätigter Name kann nicht von einer zweiten Person
  übernommen werden.
- Über den persönlichen Zugang kann jede bestätigte Person jederzeit
  (vor und nach dem Losen) ihre eigene Wunschliste pflegen (Titel +
  optional Link), die ausschließlich für die Person sichtbar ist, die
  sie zugelost bekommt.
- Organisator:in löst aus, sobald genug Leute bestätigt haben: zufällige
  Zuordnung, keine Selbstzuordnung, Ausschlüsse werden respektiert.
- Nach dem Losen zeigt der persönliche Zugang: "Du beschenkst: X" + X's
  Wunschliste.
- **Die Organisator:in kann selbst mitwichteln.** Das Admin-Dashboard
  zeigt deshalb grundsätzlich **keine** Zuordnung an — weder fremde noch
  die eigene. Nur Fortschritt (bestätigt/offen, Anzahl Wünsche je
  Person). Eine einheitliche Regel für alle statt einer Sonderbehandlung
  für den Admin-Fall.

## Non-Goals (bewusst nicht in diesem ersten Wurf)

- Kein Versand des persönlichen Links per E-Mail. Technisch naheliegend
  (Resend ist bereits integriert, `src/lib/resend.ts`), aber das würde
  E-Mail-Adressen pro Teilnehmer:in einsammeln und damit wieder Reibung
  einführen. Der Cookie + die Möglichkeit, sich den persönlichen Link
  selbst zu merken/zu kopieren, reicht für den ersten Wurf. Guter,
  eigenständiger Folge-Issue.
- Keine volle Geschenk-Lebenszyklus-Logik (idea/purchased/given) für
  Wichtel-Wunschlisten — einfache Liste aus Titel + optionalem Link,
  keine eigene Tabelle, die mit `gifts` verwandt ist (siehe Datenmodell).
- Kein erneutes Auslosen nach dem ersten Los innerhalb derselben Gruppe.
  Wer die Zuordnung verwerfen will, löscht die Gruppe und legt eine neue
  an.
- Keine Verwaltung mehrerer gleichzeitig laufender Gruppen mit
  Sonder-UI — das Datenmodell schließt mehrere Gruppen pro Account nicht
  aus, es gibt nur keinen besonderen Komfort dafür im ersten Wurf.

## Anti-Goals

- Niemand — auch nicht die Organisator:in — darf vor oder nach dem Losen
  eine fremde Zuordnung sehen können, außer der eigenen.
- Der Gruppen-Link darf nie einen persönlichen Zugang oder eine
  Zuordnung offenlegen, egal wer ihn öffnet.
- Ein gültiger persönlicher Zugang darf niemals eine `giftId`/Wunschliste
  außerhalb der eigenen Gruppe oder der eigenen Zeile lesen/schreiben
  können (gleiche Prüf-Disziplin wie bei
  `toggleGiftStatusViaSharedLink`).

## Approaches (Zugriffsmodell für anonyme Teilnehmer:innen)

**A) Supabase Anonymous Sign-In** — ein `auth.users`-Eintrag ohne
E-Mail/Passwort pro Teilnehmer:in, echte RLS-Policies über `auth.uid()`.
Näher am sonst in der App genutzten Sicherheitsmodell, aber ein neuer
Auth-Mechanismus mit eigenem Session/Cookie-Handling, den es im Projekt
noch nicht gibt — zusätzliche Komplexität für ein Projekt, das von einer
Person gepflegt wird.

**B) Service-Role-Client + Token-Prüfung im Code** (gewählt) — exakt das
bestehende Muster von `createServiceClient()` +
`toggleGiftStatusViaSharedLink` fortgeführt, jetzt auch für Schreiben.
Kein neuer Mechanismus, sondern die konsequente Erweiterung eines schon
etablierten, schon einmal für genau diesen Zweck (Fremde ohne Login,
nur per Token) gebauten Musters. Der Token *ist* das Zugriffsrecht, jede
Server Action prüft seine Zugehörigkeit von Hand.

Gewählt: B. Es gibt im Projekt bereits exakt diesen Fall (anonymes
Schreiben über einen Token, inklusive Rate-Limiting), neu wäre nur,
dass jetzt zwei verschiedene Tokenarten nötig sind (Gruppen-Token zum
Beitreten, persönlicher Claim-Token danach) statt einer.

## Constraints

- Design-System: `btn`/`surface`/Tokens etc. laut `DESIGN-DARKMODE.md`
  und `AGENTS.md` — keine neuen Farb-/Button-Stile für diese Oberfläche.
- Neuer Dashboard-Tab "Wichteln" in `DashboardNav`/`TABS`
  (`src/components/dashboard-nav.tsx`), laut AGENTS.md-Konvention für
  neue Dashboard-Bereiche.
- Rate-Limiting über `checkAndRecordAttempt` (`src/lib/rate-limit.ts`),
  zwei neue `RateLimitAction`-Werte (z. B. `"wichteln-claim"` für das
  Namen-Bestätigen, `"wichteln-wish"` fürs Wunschlisten-Schreiben) nach
  demselben Muster wie `"shared-status-toggle"`.
- PR-Titel-Konvention (`Feature: …`) für den Changelog.
- Diese Funktion durchbricht bewusst die bisherige Projektregel "jede
  Tabelle ist per RLS strikt auf den eigenen Account beschränkt"
  (`wichtel_participants`/`wichtel_assignments`/`wichtel_wishes` gehören
  keinem einzelnen `auth.users`-Konto). Sollte in
  `docs/database-schema.md` als bewusste, dokumentierte Ausnahme
  ergänzt werden, nicht stillschweigend abweichen.

## Was entschieden ist (Details)

*Fünf Lücken aus einem Review-Durchgang wurden hier bereits durch eigene,
sensible Default-Entscheidungen geschlossen (statt offen zu bleiben):
Cookie ist reine UX-Bequemlichkeit statt eigener Auth-Mechanismus,
Namen müssen pro Gruppe eindeutig sein, ein Cookie pro Gruppe statt
eines globalen, bestätigte Namen sind nicht mehr umbenennbar, und ein
"Zugang zurücksetzen"-Rettungsweg für verlorene Cookies/Links (nach dem
finalen Review auf "nur vor dem Losen" beschränkt, siehe Admin-Dashboard). Lohnt
sich beim Lesen gezielt zu prüfen.*

### Datenmodell

```sql
wichtel_groups (
  id uuid pk,
  user_id uuid not null references auth.users on delete cascade, -- Organisator:in
  name text not null,
  budget text,                 -- Freitext-Hinweis, nichts Erzwungenes
  event_date date,
  invite_token uuid unique not null default gen_random_uuid(), -- der eine Gruppen-Link
  drawn_at timestamptz,         -- gesetzt sobald ausgelost; steuert u.a. ob Ausschlüsse/Teilnehmer noch editierbar sind
  created_at, updated_at
)

wichtel_participants (
  id uuid pk,
  group_id uuid not null references wichtel_groups on delete cascade,
  name text not null,
  claim_token uuid unique,      -- NULL = noch nicht bestätigt; wird atomar beim Bestätigen gesetzt
  claimed_at timestamptz,
  created_at,
  unique (group_id, name)       -- Namen müssen innerhalb einer Gruppe eindeutig sein, sonst ist das Bestätigen nicht eindeutig zuordenbar
)

wichtel_exclusions (
  id uuid pk,
  group_id uuid not null references wichtel_groups on delete cascade,
  participant_a_id uuid not null references wichtel_participants on delete cascade,
  participant_b_id uuid not null references wichtel_participants on delete cascade,
  check (participant_a_id <> participant_b_id)
)

wichtel_assignments (
  id uuid pk,
  group_id uuid not null references wichtel_groups on delete cascade,
  giver_id uuid not null unique references wichtel_participants on delete cascade,
  receiver_id uuid not null unique references wichtel_participants on delete cascade,
  check (giver_id <> receiver_id)
)

wichtel_wishes (
  id uuid pk,
  participant_id uuid not null references wichtel_participants on delete cascade,
  title text not null,
  link text,
  created_at
)
```

Eigene Tabelle statt Wiederverwendung von `gifts`: `gifts` ist eng an
`people`/`occasions`/`user_id`-RLS gekoppelt und kennt einen
Status-Lebenszyklus, den Wichtel-Wünsche laut Non-Goals nicht brauchen.
Die UI darf sich optisch an `gift-item`/`gift-form` orientieren
(Design-System-Konsistenz), die Datenhaltung bleibt getrennt.

### RLS / Zugriff im Detail

- `wichtel_groups`: normale RLS wie überall sonst
  (`user_id = auth.uid()`), die Organisator:in verwaltet ihre Gruppe
  über den eingeloggten Client wie jede andere Ressource.
- `wichtel_participants`, `wichtel_exclusions`, `wichtel_assignments`,
  `wichtel_wishes`: **kein** Zugriff für die normale `authenticated`
  Rolle — keine Policies, die diese Rollen etwas lesen/schreiben lassen.
  Das ist bewusst auch für die eigene Organisator:in so: Die
  Admin-Oberfläche greift auf diese Tabellen ausschließlich über Server
  Actions mit dem Service-Role-Client zu, die selbst prüfen
  "gehört `group_id` der aufrufenden `user_id`?" und dabei **nie**
  `claim_token` oder `wichtel_assignments`-Zeilen zurückgeben. Damit ist
  das "Admin sieht keine Zuordnung" kein reines UI-Versprechen, sondern
  auch ohne Policy für normale authentifizierte Lesezugriffe auf
  Datenbankebene abgesichert — ein Bug in der Admin-Seite kann nichts
  leaken, was er gar nicht abfragen kann.
- Anonyme Flows (Gruppen-Link öffnen, Namen bestätigen, eigene
  Wunschliste lesen/schreiben, eigene Zuordnung lesen) laufen alle über
  Server Actions mit dem Service-Role-Client, der `invite_token` bzw.
  `claim_token` explizit gegen die jeweilige Zeile prüft — exakt wie
  `toggleGiftStatusViaSharedLink` das für `person_id`/`token` tut.

### Beitreten-Flow

1. `/wichteln/g/[inviteToken]`: Service-Role-Lookup der Gruppe über
   `invite_token`. Ungültiger/falscher Token → generische 404 (gleiche
   Masche wie beim bestehenden Teilen-Link, verrät nichts).
2. Zeigt alle `wichtel_participants`-Namen der Gruppe. Noch unbestätigte
   Namen sind anklickbar, bereits bestätigte werden ausgegraut als
   "schon bestätigt" angezeigt (nicht einfach weggelassen — sonst sieht
   man nicht, ob der eigene Name überhaupt schon "weg" ist).
3. Klick auf den eigenen Namen → Bestätigungs-Dialog ("Bist du
   `<Name>`?") → Server Action setzt `claim_token`/`claimed_at` **nur**,
   wenn `claim_token` aktuell noch `NULL` ist (atomares
   `update ... where id = $1 and claim_token is null`, gleiches Prinzip
   wie die atomare Rate-Limit-Prüfung in
   `20261030140000_rate_limit_atomic_check.sql`) — verhindert, dass zwei
   Leute gleichzeitig denselben Namen "gewinnen".
   Kein Treffer beim Update (0 betroffene Zeilen) → Fehlermeldung
   "Dieser Name wurde gerade schon bestätigt."
4. Erfolg: httpOnly-Cookie mit dem `claim_token` wird gesetzt
   (`wichtel_claim_{group_id}` — ein eigener Cookie-Name pro Gruppe,
   damit eine Person gleichzeitig in mehreren Wichtel-Gruppen auf
   demselben Gerät bestätigt bleiben kann, ohne sich gegenseitig zu
   überschreiben), zusätzlich wird der persönliche Link
   `/wichteln/p/[claimToken]` angezeigt (zum Merken/Kopieren für ein
   anderes Gerät). Weiterleitung auf die persönliche Seite.

   **Wichtig: Das Cookie ist reine UX-Bequemlichkeit, kein eigener
   Auth-Mechanismus.** Es wird nur genutzt, um `/wichteln/g/[inviteToken]`
   bei einem erneuten Besuch direkt auf die eigene persönliche Seite
   weiterzuleiten. Jede Server Action auf `/wichteln/p/[claimToken]`
   verlangt den `claim_token` weiterhin explizit aus der URL/dem
   Formular, nie nur aus dem Cookie — exakt dasselbe
   Autorisierungs-Prinzip wie bei `toggleGiftStatusViaSharedLink`, ohne
   eine neue, eigene Session-Logik einzuführen.

   Weitergeleitet wird nur, wenn der Cookie-Token noch zu einer
   bestätigten Person genau dieser Gruppe gehört; ein veralteter Cookie
   (nach Zurücksetzen/Entfernen) wird ignoriert und die normale
   Namensliste angezeigt. Nach dem Losen zeigt die Beitreten-Seite keine
   anklickbaren Namen mehr, sondern nur den Hinweis, dass schon ausgelost
   wurde (`claimParticipant` lehnt dann ebenfalls ab).

### Persönliche Seite `/wichteln/p/[claimToken]`

- Service-Role-Lookup über `claim_token`. Ungültig → generische 404.
- Vor dem Losen (`group.drawn_at is null`): "Warte auf Auslosung" +
  eigene Wunschliste editierbar (`wichtel_wishes` wo
  `participant_id = eigene Zeile`).
- Nach dem Losen: lädt die eigene `wichtel_assignments`-Zeile
  (`giver_id = eigene Zeile`) → zeigt `receiver`-Name + dessen
  `wichtel_wishes` (hier nur lesend).
- Wunschlisten-Schreiben über Rate-Limit `"wichteln-wish"`.

### Admin-Dashboard `/dashboard/wichteln`

- Eigene Gruppen auflisten (normale RLS, `wichtel_groups`).
- Pro Gruppe, über eine Server Action: Teilnehmerliste mit
  bestätigt/offen-Status und Anzahl Wünsche je Person (Zahl, nicht
  Inhalt — konservativste Variante, da es keinen Grund gibt, dass die
  Organisator:in fremde Wunschlisten-Inhalte sehen muss).
- Ausschlusspaare verwalten (Zwei-Personen-Auswahl aus den eingetragenen
  Namen) — editierbar nur vor dem Losen, danach festgeschrieben.
- "Jetzt auslosen"-Button, aktiv ab mindestens 3 bestätigten
  Teilnehmer:innen (unter 3 ist eine "geheime" Zuordnung kaum sinnvoll
  möglich). Lost nur unter den **bestätigten** Teilnehmer:innen aus — wer
  nie bestätigt, fällt einfach aus der Runde, blockiert sie aber nicht.
- Gruppe löschen (vor dem Losen jederzeit; danach mit Warnhinweis, dass
  das auch alle Zuordnungen/Wunschlisten löscht).
- **"Zugang zurücksetzen" pro Teilnehmer:in** (**nur vor dem Losen**, nur
  für bestätigte Namen, mit Bestätigungs-Popup): setzt nur
  `claim_token`/`claimed_at` auf `NULL` zurück — die Organisator:in sieht
  dabei nie den Token selbst, nur den Namen in der Liste. Die Person
  erscheint danach auf der Beitreten-Seite wieder als unbestätigt und kann
  sich erneut über den Gruppen-Link bestätigen; `wichtel_wishes` hängt an
  der stabilen `participant_id` (nicht am Claim-Token), die eigene
  Wunschliste bleibt dabei erhalten. Das ist der Rettungsweg für "Cookie
  gelöscht, Link verloren" vor dem Losen (bewusst kein E-Mail-Versand als
  Rettungsweg, siehe Non-Goals).

  *Bewusste Umkehr (finales Branch-Review):* Ursprünglich sollte das
  Zurücksetzen auch **nach** dem Losen funktionieren. Das widerspricht
  aber der zentralen Zusage "nicht einmal die Organisator:in sieht fremde
  Zuordnungen": Nach einem Zurücksetzen wäre der Name auf dem einen
  Gruppen-Link wieder offen — und diesen Link hat die Organisator:in
  selbst. Sie könnte den Namen bestätigen und, weil `wichtel_assignments`
  an der `participant_id` hängt, die echte Zuordnung dieser Person lesen.
  Ohne Konten lassen sich beide Ziele nicht gleichzeitig halten; die
  Zusage hat Vorrang. Nach dem Losen lehnt `resetParticipantAccess` daher
  ab (Button ausgeblendet), und `claimParticipant` nimmt nach dem Losen
  generell keine Bestätigungen mehr an. Beide prüfen dafür nicht nur
  `drawn_at` (das die Organisator:in über ihre eigene RLS-Update-Policy auf
  `wichtel_groups` direkt zurücksetzen könnte), sondern zusätzlich, ob es
  für die Gruppe schon `wichtel_assignments`-Zeilen gibt (nur die Anzahl).
  Damit ist nach dem Losen der
  **eigene gespeicherte Link** der Rettungsweg — deshalb ist der Cookie
  ein Jahr gültig (statt nur für die Browser-Sitzung), der persönliche
  Link wird als absolute URL mit Kopieren-Button angezeigt und steht
  zusätzlich jederzeit auf der persönlichen Seite selbst (zum Speichern
  für ein weiteres Gerät).
- Einen bereits bestätigten Namen (`claim_token` gesetzt) kann die
  Organisator:in vor dem Losen zwar noch entfernen, aber **nicht mehr
  umbenennen** — ein Rename würde den schon ausgegebenen persönlichen
  Link/Cookie stillschweigend verwaisen lassen. Entfernen zeigt einen
  Warnhinweis ("Die Person verliert damit ihren Zugang zu dieser
  Wichtel-Runde").

### Losalgorithmus

Zufällige Permutation der bestätigten Teilnehmer:innen (Fisher–Yates),
`giver[i] -> receiver[i]`. Wiederholen (bis zu ~200 Versuche) bis eine
Permutation ohne Selbstzuordnung und ohne verletzte Ausschlusspaare
gefunden ist. Kein Treffer nach den Versuchen → Fehlermeldung an die
Organisator:in ("Mit diesen Ausschlüssen nicht lösbar, bitte reduzieren")
statt eines Absturzes — relevanter Randfall bei kleinen Gruppen mit
vielen Ausschlüssen. Läuft als eine Server Action, Insert in
`wichtel_assignments` und Setzen von `drawn_at` in einer Transaktion.

## Was dem:der Umsetzer:in überlassen bleibt

- Exakte UI-Texte/Copy auf allen neuen Seiten.
- Cookie-Name, -Scope und -Ablaufdauer für den persönlichen Zugang.
- Ob die Anzahl-Wünsche-Anzeige im Admin-Dashboard als Zahl oder
  simples Badge/Icon dargestellt wird (Design-System-Konventionen
  anwenden).
- Exakter Zuschnitt der Server Actions (z. B. ob Beitreten und
  Wunschliste in `src/app/actions/wichteln.ts` zusammen oder getrennt
  liegen).
- Die konkrete Ergänzung in `docs/database-schema.md` für die
  RLS-Ausnahme dieser vier Tabellen.
- Tests, mindestens: Namen-Bestätigen (Erfolg, Doppel-Bestätigung
  schlägt fehl, ungültiger Gruppen-Token → 404), Losalgorithmus (keine
  Selbstzuordnung, Ausschlüsse werden respektiert, unlösbarer Fall gibt
  Fehler statt Absturz, Ergebnis ist bei wiederholtem Aufruf
  unterschiedlich/zufällig), persönliche Seite (ungültiger Claim-Token →
  404, zeigt vor dem Losen keine Zuordnung, zeigt danach nur die eigene),
  Admin-Dashboard fragt zu keinem Zeitpunkt `wichtel_assignments` ab,
  Wunschlisten-Schreiben nur für die eigene `participant_id` möglich.
