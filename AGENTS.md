<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Design-System (verbindlich für neue UI)

Details und Werte: `DESIGN-DARKMODE.md`, Tokens und Komponenten in `src/app/globals.css`.

- **Farben nur über Tokens** (`bg-card`, `text-muted`, `border-line`, `text-accent`, `bg-danger-bg` ...). Keine rohen Tailwind-Farben (`neutral-*`, `red-*`, `green-*`, Hex-Werte) und keine `dark:`-Farbpaare in Komponenten. Hell/Dunkel und alle Paletten (`data-palette`: klassisch, rose, beere, ozean, salbei, graphit) laufen allein über die Tokens.
- **Neue Palette** = ein Hell- und ein Dunkel-Block in `globals.css` plus Eintrag in `PALETTES` (`src/components/palette-picker.tsx`).
- **Buttons:** `btn` + `btn-primary | btn-secondary | btn-outline | btn-danger | btn-danger-outline`, optional `btn-sm`. Keine eigenen Hover-/Aktiv-Effekte pro Button. Zusätzlich gibt es `btn-success` für bestätigte Zustände (dauerhaft bei „besorgt“, rund 2 Sekunden nach „Link kopiert“). Ausnahmen mit eigenen Effekten: die runden Icon-Buttons im Header (`site-header.tsx`, `theme-toggle.tsx`, `palette-picker.tsx`, mit `active:scale-95`, weil `btn` auf der Headerfläche nicht passt) und der Link-Chip `gift-link.tsx` (kleine Verschiebung beim Hover, kein Button).
- **Karten/Boxen:** `surface` (Rand + Schatten); klickbare Karten zusätzlich `surface-interactive`, gestrichelte Platzhalter `surface-dashed`. Hover nur bei Zeigergeräten, 150-200 ms, `prefers-reduced-motion` beachten.
- **Eingabefelder:** `rounded-lg border border-input-border bg-input-bg` mit Fokusring (`focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25`).
- **Status-Hinweise:** `danger-*` / `success-*`-Tokens, nie nur Farbe (immer Text/Icon dazu).
- **Header:** Hintergrund kommt aus `--header-bg` (einfarbig oder Verlauf je Palette).
- Texte mindestens 4,5:1 Kontrast, in beiden Modi und jeder Palette.
- **Scroll-Animation:** Boxen/Karten bekommen die Klasse `reveal`; `surface` bringt sie nicht von selbst mit, also `surface reveal` zusammen setzen (Ausnahmen: Skeletons in `loading.tsx`/`skeleton.tsx` und die feste mobile Tabbar). `ScrollReveal` blendet sie beim Hereinscrollen ein (350 ms, gestaffelt, nur Opacity/Transform) und beachtet `prefers-reduced-motion`. Keine eigenen Scroll-Animationen pro Komponente bauen.
- **Weitere Animationen:** Löschen aus Listen mit `useRemoveAnimation` (`src/lib/use-remove-animation.ts`: `start()` beim Absenden, `cancel()` bei Fehler). Popups nutzen `Modal` (Klasse `app-dialog`, blendet ein/aus), Meldungen `Toast`, aufklappende Bereiche die Klasse `anim-in`, Statuswechsel `useStatusAnimation`. Dauer 150-350 ms, nur Transparenz/Größe/Position, immer `prefers-reduced-motion` beachten; keine eigenen Einzel-Animationen pro Komponente. Ausnahmen (längerer Erfolgs-Hinweis bzw. Füllstand): `card-saved` (700 ms, Schatten + Hintergrund, nur zusammen mit sichtbarem Zustand), `status-done` (520 ms)/`status-check` (460 ms) und der Fortschrittsbalken in `dashboard-overview.tsx` (`duration-500`, Breite).
- **Formulare:** `form-stagger` für gestaffeltes Einblenden der Felder, Abbrechen mit `form-out`, Fehler mit `form-shake`, Speichern mit `card-saved` (Muster siehe `gift-item.tsx`; `person-card.tsx` zeigt `form-out`). Fehlermeldungen mit `anim-in`.
- **Skeletons:** `loading.tsx` baut den echten Seitenaufbau mit den Bausteinen aus `src/components/skeleton.tsx` (`SkeletonRegion`, `Skeleton`, Karten in `surface`); kein `animate-pulse`.
- **Seiten ohne eigene `loading.tsx` (Beispiele):** `admin/page.tsx`, `teilen/[token]/page.tsx`, `wichteln/g/[inviteToken]` und `wichteln/p/[claimToken]` sowie Startseite, Auth-Seiten, Impressum und Datenschutz. Für neue Datenseiten unter `/dashboard` einen passenden Skeleton über `loading.tsx` vorsehen.
- **Navigation:** `DashboardNav` (Header-Tabs mit Symbol und gleitender Markierung ab `sm`, schwebende runde Tabbar unten auf dem Handy). Neue Dashboard-Bereiche dort in `TABS` ergänzen.

## Changelog und PR-Titel

`CHANGELOG.md` wird automatisch gepflegt: Nach jedem Merge nach `main` trägt `.github/workflows/changelog.yml` den **PR-Titel** samt Nummer ein. Deshalb PR-Titel im Format `Feature: …`, `Fix: …`, `Chore: …` oder `Docs: …` schreiben (kurz, auf Deutsch, aus Sicht der Nutzer:innen), nicht `Design:` oder `CI:`. Den Changelog nicht von Hand bearbeiten; der Merge muss ein Merge-Commit sein ("Merge pull request #N"), kein Squash.
