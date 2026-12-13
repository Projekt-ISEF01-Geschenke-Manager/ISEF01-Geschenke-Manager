# Design: Bilder beim Konto-Löschen mitlöschen (#262)

Teil der Abarbeitung der Hoch-Issues #261-#265 und #284 (ein PR pro Issue).

## Warum
`auth.admin.deleteUser` löscht Tabellenzeilen per `on delete cascade`, aber keine
Dateien im öffentlichen Bucket `gift-images` (`{user_id}/{gift_id}`). Nach einer
Kontolöschung (Admin oder Löschanfrage per Mail) bleiben Bilder per URL abrufbar.
Das widerspricht `docs/auth-flow.md:65` und der Datenschutzerklärung.

## Ziele
- Beim Admin-Löschen eines Kontos werden alle Dateien unter `{user_id}/` entfernt.
- Schlägt das Aufräumen fehl, bleibt das Konto bestehen (erneut versuchbar, keine Waisen).

## Nicht-Ziele
- Cron für unbestätigte Konten (dort gibt es keine Uploads, Konto ist nie angemeldet).
- Löschen direkt im Supabase-Dashboard (umgeht die App; wird dokumentiert).

## Ansätze
1. **Helfer in der App vor `deleteUser` (gewählt):** `removeUserGiftImages(supabase, userId)`
   listet den Ordner per Service-Client und entfernt die Dateien. Einfach, testbar.
2. DB-Trigger auf `auth.users`: scheidet aus, Supabase blockiert direktes Löschen
   in `storage.objects`.
3. Nur Doku anpassen: lässt die Datenschutzlücke bestehen.

## Design
- `src/lib/gift-image.ts` (oder eigene Datei): `removeUserGiftImages` mit Paginierung
  (`list` liefert max. 100 Einträge pro Aufruf), `remove` in einem Rutsch je Seite,
  Rückgabe `{ error? }`.
- `deleteAccount` (`src/app/actions/admin.ts`): Helfer zuerst; bei Fehler Abbruch mit
  deutscher Fehlermeldung, sonst `deleteUser`.
- Doku: `docs/auth-flow.md` Abschnitt 6 und Datenschutz §8 nennen das Mitlöschen der
  Bilder und den Hinweis zum Dashboard-Löschen.
- Tests (vitest, Mocks wie in `rate-limit.test.ts`): leerer Ordner, mehrere Seiten,
  Fehler bei `list`/`remove`, `deleteAccount` bricht bei Storage-Fehler ab.
