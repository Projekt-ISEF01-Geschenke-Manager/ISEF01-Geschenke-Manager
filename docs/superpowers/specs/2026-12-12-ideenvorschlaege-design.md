# Ideenvorschläge aus Interessen und früheren Geschenken

Umsetzt: [#85](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/85).
KI-Ausblick: [#255](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/255).

## Intent

Auf der Personenseite sollen Vorschläge stehen, die erkennbar aus den
Daten der Person entstehen: ihre Interessen, ihre früheren Geschenke und
die vorhandenen Ideen. Der erste Entwurf nutzte nur die Interessen; frühere
Geschenke und Ideen dienten nur zum Aussortieren. Das erfüllt die
Anforderung "aus früheren Geschenken und vorhandenen Ideen" nicht.
Zweck: weniger Einfallslosigkeit bei Geburtstag und Weihnachten.

## Goals

- Vorschläge entstehen aus drei Signalen: Interessen, frühere Geschenke
  (Titel und Beschreibung), vorhandene Ideen (Titel).
- Jeder Vorschlag nennt seine Quelle ("Passt zu „Lesen“", "Du hast
  „Kochbuch“ geschenkt", "Passt zur Idee „Handmühle“").
- Vorschläge lassen sich mit einem Klick in die Ideenliste übernehmen
  (besteht, `createGift`).
- Nichts wird vorgeschlagen, was die Person schon als Idee oder früheres
  Geschenk hat.

## Non-Goals

- Keine KI (siehe #255), keine Preise, keine Anlass-spezifischen Vorschläge.
- Kein "Nicht interessiert"-Button, kein Lernen aus Ablehnungen.
- Keine neuen Datenbankspalten, keine Migration.

## Anti-Goals

- Die Karte darf keine Standardliste als persönliche Empfehlung ausgeben:
  allgemeine Ideen sind als "Allgemeine Idee" gekennzeichnet.
- Treffer durch Zufallsähnlichkeit ("rad" in "Parade") sind ein Fehler.

## Constraints

- Design-System aus `AGENTS.md`, deutsche Texte, Tokens statt Farben.
- Kein Netzwerk, keine Weitergabe von Personendaten.
- Reine Funktion in `src/lib/gift-suggestions.ts`, mit Vitest-Tests.

## Approaches

1. **Regelbasiert, ausgebaut (gewählt).** Katalog nach Themenfeldern, Abgleich
   über alle drei Signale. Kostenlos, nachvollziehbar, testbar. Grenze:
   unbekannte Begriffe ergeben nur allgemeine Ideen.
2. **KI (Claude API).** Versteht freie Texte, braucht Schlüssel, Kosten,
   Datenschutz-Ergänzung. Als Ausblick in #255.
3. **Beides mit Button.** Größter Aufwand, zwei Wege zu pflegen. Später
   über #255 möglich.

## Design (Entscheidungen der Nutzer:in: Weg 1)

**Katalog:** Themenfelder mit `label`, `keywords` und `ideas` (Lesen,
Kochen, Kaffee/Tee, Wein/Drinks, Sport, Outdoor, Radfahren, Musik, Garten,
Reisen, Film, Spiele, Foto, Kreatives, Tiere, Technik, Süßes).

**Ablauf von `suggestGifts({ interests, pastGifts, ideas })`:**

1. Je Signal (Interesse, früheres Geschenk, Idee) die Themenfelder finden,
   deren Stichwort am Wortanfang eines Wortes im Text steht.
2. Pro Themenfeld einen Wert bilden: Interesse 3, früheres Geschenk 2,
   Idee 1. Treffer addieren sich. Absteigend sortieren.
3. Ideen runden­weise über die Themenfelder verteilen (jedes Feld erst
   eine Idee, dann die zweite …), damit ein Feld nicht alle Plätze füllt.
4. Ideen weglassen, deren Titel (normalisiert) schon als Idee oder früheres
   Geschenk vorkommt.
5. Mit allgemeinen Ideen auffüllen, höchstens 5 insgesamt (Top 5, Akzeptanzkriterium aus #27).

**Quelle je Vorschlag:** das stärkste Signal des Themenfelds ("Passt zu
„Lesen“" bei Interesse, "Du hast „Kochbuch“ geschenkt", "Passt zur Idee
„Handmühle“").

**Seite:** `page.tsx` übergibt Interessen, frühere Geschenke (Titel,
Beschreibung) und aktive Ideen (Titel). Karte und Übernehmen-Button
bleiben wie gebaut.

## Left to the builder (meine Entscheidungen, bitte prüfen)

- Gewichte 3/2/1 und Wortanfang-Abgleich sind Annahmen.
- Umlaute werden beim Abgleich vereinheitlicht (ä = ae usw.).
- Maximum ist 5 (Akzeptanzkriterium aus #27; zuerst waren es 6).
- Tests: Quelle je Signal, Gewichtung, Auslassen vorhandener Titel,
  Wortanfang statt Teilstring, Fallback.
