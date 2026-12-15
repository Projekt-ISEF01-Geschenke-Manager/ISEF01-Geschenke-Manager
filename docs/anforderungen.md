# Anforderungen und ihre Umsetzung

Zuordnung der zwölf funktionalen Anforderungen (A1–A12) für Thema E „Geschenke-Manager“ zu den Stellen im Code. Die Kurzbeschreibungen stammen aus der Doku und den Code-Kommentaren dieses Repos (vor allem [`database-schema.md`](database-schema.md), Abschnitt 5, und den Specs unter [`superpowers/specs/`](superpowers/specs/)). Der ISEF01-Projektbericht mit dem Originalwortlaut liegt nicht im Repo; ein Abgleich mit dessen Text ist hier deshalb nicht enthalten. Qualitätsanforderungen (QA…) und Zusatzanforderungen (ZA…) stehen nicht in dieser Tabelle.

| Nr. | Anforderung (Kurzfassung laut Repo-Doku) | Stufe | Umsetzung im Code |
| --- | --- | --- | --- |
| A1 | Personen mit Geburtstag (Jahr optional), Interessen/Tags und Notiz | MVP | [`actions/people.ts`](../src/app/actions/people.ts), [`person-form.tsx`](../src/components/person-form.tsx) |
| A2 | Frühere Geschenke je Person dokumentieren | 2 | [`previous-gifts-card.tsx`](../src/components/previous-gifts-card.tsx), `addPastGift` in [`actions/gifts.ts`](../src/app/actions/gifts.ts) |
| A3 | Feste und frei erstellbare Anlässe | MVP / 2 | [`actions/occasions.ts`](../src/app/actions/occasions.ts), [`occasion-form.tsx`](../src/components/occasion-form.tsx), Trigger `handle_new_user` (Migration `20261022200000`) |
| A4 | Geschenkideen mit Anlass und Status; abhakbare Aufgaben je Idee | MVP / 3 | [`gift-form.tsx`](../src/components/gift-form.tsx), [`actions/gifts.ts`](../src/app/actions/gifts.ts), [`actions/gift-tasks.ts`](../src/app/actions/gift-tasks.ts) |
| A5 | Gemeinsame Ansicht von Geschenken und Ideen je Person | MVP | [`dashboard/personen/[id]/page.tsx`](../src/app/dashboard/personen/%5Bid%5D/page.tsx) |
| A6 | Automatische Geburtstagserinnerung per E-Mail, einstellbar | 2 | [`cron/send-birthday-reminders.ts`](../src/lib/cron/send-birthday-reminders.ts), [`actions/settings.ts`](../src/app/actions/settings.ts) |
| A7 | Weihnachts-Statusübersicht per E-Mail (Kaufstatus je Person) | 2 | [`cron/send-christmas-status.ts`](../src/lib/cron/send-christmas-status.ts) |
| A8 | Schnelles Speichern von Text und Link; Bild-Upload | MVP / 3 | [`quick-add-gift-form.tsx`](../src/components/quick-add-gift-form.tsx), [`actions/gifts.ts`](../src/app/actions/gifts.ts), Storage-Bucket `gift-images` |
| A9 | Umwandlung Idee → Geschenk (Verlauf) | 2 | `setGiftStatus` in [`actions/gifts.ts`](../src/app/actions/gifts.ts), [`cron/convert-past-gifts.ts`](../src/lib/cron/convert-past-gifts.ts) |
| A10 | Teilen von Ideen per Link, mehrere Personen und Links | MVP | [`actions/shared-links.ts`](../src/app/actions/shared-links.ts), [`actions/shared-gifts.ts`](../src/app/actions/shared-gifts.ts), [`teilen/[token]/page.tsx`](../src/app/teilen/%5Btoken%5D/page.tsx) |
| A11 | Gesamtliste ansehen, drucken, als HTML exportieren | 2 | [`dashboard/gesamtliste/page.tsx`](../src/app/dashboard/gesamtliste/page.tsx), [`full-list.ts`](../src/lib/full-list.ts) |
| A12 | Automatische Ideenvorschläge (regelbasiert, Top 5) | 3 | [`gift-suggestions.ts`](../src/lib/gift-suggestions.ts) (`MAX_GIFT_SUGGESTIONS = 5`), [`gift-suggestions-card.tsx`](../src/components/gift-suggestions-card.tsx) |

Eine KI-Erweiterung der Vorschläge ist als Ausblick in [#255](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/255) festgehalten und nicht Teil dieser Tabelle.
