# Codacy-Fundbewertung (26.12.2026)

**Geltungsbereich:** `main` bei Commit [e6cea518](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/commit/e6cea518840c526e30cf4e582066ce2a6abe2c3d). Anlass ist die Nachfrage aus der abschließenden QS (QA4/QA8): Auf der [Codacy-Issue-Seite](https://app.codacy.com/gh/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/issues/current) wurden sieben offene Funde angezeigt, davon sechs der Kategorie Security und einer der Kategorie Error prone.

**Status:** Technischer Erstreview mit isolierten Nachweisen; unabhängiger QS-Gegenreview ausstehend. Die nachstehenden Entscheidungen sind Vorschläge, keine bereits erfolgten Codacy-Ignorierungen. Keine Änderung an der Anwendung, an Codacy-Regeln, der Produktionsdatenbank oder der Word-Dokumentation.

## Einzelbewertung

Die Schweregrade entsprechen der Codacy-Anzeige, nicht einer neu ermittelten Risikobewertung.

| ID | Meldung / Schweregrad | Fundstelle | Technische Begründung | Vorgeschlagene Einstufung / Nachweis |
| --- | --- | --- | --- | --- |
| C01 | String comparison / Timing attack (Critical) | `src/app/actions/auth.ts:79` | `password` und `passwordRepeat` stammen beide aus demselben Registrierungsformular. Kein gespeichertes oder serverseitig geheimes Passwort wird an dieser Stelle verglichen. | False positive, E1 |
| C02 | Potential timing attack; left side: true (High) | `src/app/actions/auth.ts:79` | Derselbe Vergleich wie C01; kein geheimes Gegenstück, aus dessen Vergleichszeit ein Dritter Informationen ableiten könnte. | False positive, E1 |
| C03 | Potential timing attack; left side: password (Critical) | `src/app/actions/auth.ts:79` | Derselbe Vergleich wie C01. Die eigentliche Authentifizierung erfolgt über Supabase, nicht über diese Gleichheitsprüfung. | False positive, E1 |
| C04 | Unencoded input `themeInitScript` in HTML context (High) | `src/app/layout.tsx:67` | Das Script wird aus fest im Quellcode definierten Farbkonstanten erzeugt. Die gespeicherten Werte werden zur Laufzeit als DOM-Attribute behandelt, nicht in HTML oder JavaScript-Quelltext interpoliert. | Not exploitable im geprüften Kontext, E2 |
| C05 | `dangerouslySetInnerHTML` / XSS (Critical) | `src/app/layout.tsx:64–67` | Der erkannte HTML-Sink existiert tatsächlich. Das übergebene Script ist statisch, abgesehen von serialisierten, festen Farbkonstanten. Kein Request- oder Datenbankwert fließt in seinen Quelltext ein. | Not exploitable im geprüften Kontext, E2 |
| C06 | Hardcoded tokens (Critical) | `src/app/dashboard/teilen/page.tsx:29` | `token: link.token` liest aus der Datenbank. Die Migration definiert den Token als zufällige UUID mit Unique-Constraint; es existiert keine fest codierte Token-Konstante. | False positive bezüglich Hardcoding, E3 |
| C07 | Referenced file `DESIGN-DARKMODE.md` not found (High, Error prone) | `AGENTS.md` (Codacy zeigt Zeile 1; Referenz in Zeile 13) | Die referenzierte Datei liegt im Repository-Root und ist im geprüften Commit versioniert. Die Ursache des Workspace-Funds ist nicht weiter untersucht. | False positive bezüglich fehlender Repository-Datei, E4 |

## Nachweise

Am 26.12.2026 wurde der oben genannte Commit in einem separaten, lokalen Checkout untersucht (Node.js 24.24.0, Vitest 5.0.5). Es wurden ausschließlich synthetische Testdaten und Mocks verwendet.

### E1 – Passwortvergleich

- [auth.ts, Zeilen 59–105](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/blob/e6cea518840c526e30cf4e582066ce2a6abe2c3d/src/app/actions/auth.ts#L59-L105): Beide Operanden werden aus `FormData` gelesen; der Vergleich liegt vor dem Supabase-Aufruf. Bei ungleichen Eingaben wird mit einer Validierungsantwort abgebrochen, ohne Supabase aufzurufen.
- Der Test `lehnt nicht übereinstimmende Passwörter ab` in `src/app/actions/auth.test.ts` prüft diesen Abbruch. Ein weiterer Test prüft, dass fehlerhafte Eingaben das Passwort nicht in der Antwort enthalten. Login und Reset werden in derselben Datei getrennt getestet.
- Für diesen Fund ist nicht nachzuweisen, dass JavaScript-Zeichenkettenvergleiche konstantzeitig sind. Entscheidend ist, dass beide verglichenen Werte für den Anfragenden bekannt sind. Bei künftigem Vergleich eines serverseitigen Geheimnisses muss neu bewertet werden.

### E2 – Inline-Theme-Script

- [layout.tsx:38–67](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/blob/e6cea518840c526e30cf4e582066ce2a6abe2c3d/src/app/layout.tsx#L38-L67) interpoliert nur `JSON.stringify(THEME_COLORS)` und `JSON.stringify(DEFAULT_PALETTE)`; beide sind [fest definierte Konstanten](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/blob/e6cea518840c526e30cf4e582066ce2a6abe2c3d/src/lib/theme-color.ts#L8-L18).
- Das Script läuft bewusst vor dem ersten Paint. `localStorage`-Werte werden über `setAttribute` verarbeitet; die Farbwahl verwendet nur eigene Eigenschaften der statischen Farbtabelle, andernfalls die Standardfarbe. Es findet keine HTML-Interpretation der gespeicherten Werte in diesem Script statt.
- Zusätzlich wurde das aus dem unveränderten Quelltext extrahierte Script in vier isolierten JSDOM-Fixtures ausgeführt: markup-artige Werte in `theme`, `palette` und `reduceMotion`, sowie `__proto__` als Palettenwert. **4/4 bestanden:** keine neuen HTML-Elemente, korrekte Standardfarbe; Werte in `theme`/`palette` blieben Attributwerte; ein ungültiges `reduceMotion` aktivierte die Option nicht. Das ist ein gezielter DOM-Verhaltenstest, kein vollständiger Browser-Penetrationstest.

Reproduktion (aus dem Repository-Root, nach `npm ci`, mit Node.js 24):

```bash
node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { THEME_COLORS, DEFAULT_PALETTE } from "./src/lib/theme-color.ts";

const source = readFileSync("src/app/layout.tsx", "utf8");
const literal = source.match(/const themeInitScript = `([\s\S]*?)`;/)?.[1];
assert.ok(literal);
const script = literal
  .replace('${JSON.stringify(THEME_COLORS)}', JSON.stringify(THEME_COLORS))
  .replace('${JSON.stringify(DEFAULT_PALETTE)}', JSON.stringify(DEFAULT_PALETTE));
assert.ok(!script.includes('${'));

const cases = [
  ["theme", "<b>triage</b>"],
  ["palette", "<b>triage</b>"],
  ["palette", "__proto__"],
  ["reduceMotion", "<b>triage</b>"],
];
for (const [key, value] of cases) {
  const d = new JSDOM(
    '<!doctype html><html><head><meta name="theme-color" content=""></head><body></body></html>',
    { url: "http://localhost", runScripts: "outside-only" },
  );
  const w = d.window;
  w.matchMedia = () => ({ matches: false });
  w.localStorage.setItem(key, value);
  w.eval(script);
  assert.equal(w.document.querySelectorAll("b").length, 0);
  assert.equal(w.document.querySelector('meta[name="theme-color"]').content,
    THEME_COLORS[DEFAULT_PALETTE].light);
  if (key === "theme" || key === "palette")
    assert.equal(w.document.documentElement.getAttribute("data-" + key), value);
  if (key === "reduceMotion")
    assert.equal(w.document.documentElement.hasAttribute("data-reduce-motion"), false);
  d.window.close();
  console.log("PASS", key);
}
JS
```

Der Reproduktionsausschnitt verwendet bewusst harmlose HTML-Markierungen statt ausführbarer Nutzlast. Er prüft dieselbe Eigenschaft: dass Eingaben nicht als HTML-Elemente geparst werden. Bei künftigem Einbetten von Benutzer-, Umgebungs- oder Datenbankwerten in den Script-Quelltext ist die Bewertung neu vorzunehmen.

### E3 – Freigabe-Token

- [Migration 20261029210000, Zeilen 64–101](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/blob/e6cea518840c526e30cf4e582066ce2a6abe2c3d/supabase/migrations/20261029210000_people_birthday_interests_sharing.sql#L64-L101): `token uuid not null unique default gen_random_uuid()`; RLS für eigene Links.
- [createSharedLink](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/blob/e6cea518840c526e30cf4e582066ce2a6abe2c3d/src/app/actions/shared-links.ts) legt einen Link mit `user_id` an und erhält den Token von Supabase; [SharedLinksPage](https://github.com/Projekt-ISEF01-Geschenke-Manager/ISEF01-Geschenke-Manager/blob/e6cea518840c526e30cf4e582066ce2a6abe2c3d/src/app/dashboard/teilen/page.tsx#L19-L33) reicht diesen Datenbankwert weiter.
- Die lokalen Mock-Tests zur Anlage und zum Widerruf sowie zur öffentlichen Route und Statusänderung prüfen unter anderem ungültige/widerrufene Tokens, Besitzer- und Personenzuordnung und Ausschluss früherer Geschenke. Der Link-Token ist ein gewolltes Zugriffsmerkmal und darf nicht als fest codiertes Geheimnis missverstanden werden.
- Die tatsächliche UUID-Erzeugung und RLS-Durchsetzung auf einer echten Supabase-Datenbank wurden für diese Triage **nicht** ausgeführt. Eine separate Integrationstestumgebung wäre für einen weitergehenden End-to-End-Nachweis nötig. Der Vorwurf eines Hardcodings lässt sich bereits anhand des konkreten Datenflusses widerlegen. Kein produktiver Freigabelink wurde erstellt, gelesen oder widerrufen.

### E4 – Markdown-Referenz

```bash
git ls-files --error-unmatch DESIGN-DARKMODE.md
```

Ergebnis: `DESIGN-DARKMODE.md` liegt im geprüften Commit vor. Die Referenz in `AGENTS.md` ist damit nicht aufgrund einer fehlenden Repository-Datei fehlerhaft.

### Automatisierte Regressionstests

```bash
npm test -- src/app/actions/auth.test.ts src/app/actions/shared-links.test.ts \
  'src/app/teilen/[token]/page.test.ts' src/app/actions/shared-gifts.test.ts \
  src/lib/theme-color.test.ts src/lib/migrations-security.test.ts
```

Resultat: **71/71 bestanden, 6/6 Testdateien**. Die Tests ersetzen keine vollständige Sicherheitsprüfung und die Supabase-Aufrufe werden überwiegend gemockt.

## Weiteres Vorgehen

1. QS prüft die sieben Einzelfundbewertungen, die genannten Code-Stellen und die Grenzen der Testnachweise unabhängig.
2. Erst nach Freigabe die jeweiligen Funde einzeln mit Begründung in Codacy als False positive bzw. Not exploitable klassifizieren. Die Regeln bleiben aktiv; keine Datei und kein Muster wird hierfür zusätzlich ausgeschlossen. Siehe [Codacy-Dokumentation](https://docs.codacy.com/repositories/issues/).
3. Codacy-Ergebnis nach der nächsten Analyse prüfen. Änderungen an den betroffenen Datenflüssen oder neue Funde erfordern eine erneute Bewertung. GitHub CodeQL und Dependabot bleiben unabhängige Prüfinstanzen.

Die Bewertung beschränkt sich auf diese sieben Meldungen im dokumentierten Commit. Sie ist keine Aussage, dass die gesamte Anwendung frei von Schwachstellen ist.
