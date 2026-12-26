# Changelog

Wird automatisch gepflegt: Nach jedem Merge eines Pull Requests nach `main`
ergänzt der Workflow [`.github/workflows/changelog.yml`](.github/workflows/changelog.yml)
hier automatisch einen Eintrag mit PR-Titel und -Nummer. Kein manueller
Schritt vor dem Merge nötig.

## 2026-12-26
- Docs: Codacy-Sicherheitsfunde nachvollziehbar bewerten (#352)

## 2026-12-23
- Chore: Stryker minimatch-Sicherheitsupdate (#351)
- Feature: Offene Geschenkaufgaben in der Weihnachtsmail (A7-02) (#350)
- Docs: Stand der Datenschutzerklärung aktualisieren (#349)
- Docs: README mit Produktvorschau und Screenshots überarbeiten (#348)
- Fix: Löschung früherer Geschenke sicher auf Verlauf beschränken (#347)
- Fix: Deutsche UI-Texte und Fehlerseite vereinheitlichen (#346)
- Fix: Vercel-Serverfunktionen in Frankfurt ausführen (#345)
- Feature: Frühere Geschenke bearbeiten und löschen (#343)
- Chore: Sicherheitsupdates für qs und minimatch (#344)
- Chore(deps-dev): Bump semver from 6.3.1 to 6.3.2 (#339)
- Fix: Auth-Bestätigungsparameter zur Laufzeit validieren (#341)
- Chore: Sicherheitsupdate für parse5 (#342)

## 2026-12-21
- Chore(deps): Bump vite from 8.3.5 to 8.4.4 (#338)

## 2026-12-15
- Fix: Deutsche Formularfehler ohne technische Rohtexte (#329)
- Docs: Seiten ohne loading.tsx als Ausnahmen genannt (#337)
- Docs: btn-success und Header-Buttons als Ausnahmen dokumentiert (#336)
- Docs: Umsetzungspläne tragen den Status umgesetzt (#333)
- Docs: README nennt die Grenzen bei Cron-Ausfall (#332)
- Fix: Erneuter Bestätigungsversand nutzt dieselbe Redirect-Option (#328)
- Docs: README nennt Einstellungen und Admin-Bereich (#331)
- Docs: README nennt NEXT_PUBLIC_SITE_URL und die Schlüsselnamen (#330)
- Fix: Suchfeld zeigt den Fokusring (#327)
- Docs: Design-Dokument stimmt wieder mit dem Code überein (#335)
- Chore: npm run lint ignoriert Werkzeugordner (#334)
- Fix: Mobile Dashboard-Tabs lesbar und zentriert halten (#326)
- Fix: Kopier- und Speicherfeedback verschwindet wieder automatisch (#325)
- Fix: 29. Februar funktioniert auch in Nicht-Schaltjahren (#323)
- Docs: Datenschutzerklärung beschreibt alle Datenflüsse (#322)
- Docs: Anforderungen A1-A12 den Dateien zugeordnet (#321)
- Docs: Animationsregel nennt ihre Ausnahmen (#320)
- Fix: Geteilte Ansicht nennt sich nicht mehr „nur lesen“ (#313)
- Fix: Mobile Tabbar passt sich neuen Tabs automatisch an (#318)
- Fix: Header der klassischen Palette hat genug Kontrast (#317)
- Fix: Löschen und Widerrufen fragen im App-Popup nach (#315)
- Fix: Geteilte Seite zeigt nur Ideen des Link-Besitzers (#310)
- Fix: Wichtel-Auslosung meldet „nicht lösbar“ nur noch, wenn es stimmt (#324)
- Docs: surface und reveal gehören zusammen gesetzt (#319)
- Fix: Header-Farben laufen über Design-Tokens (#316)
- Fix: Fehlermeldungen blenden überall weich ein (#314)
- Fix: Dashboard nennt keine falsche Uhrzeit für die Erinnerung mehr (#312)
- Fix: Zurücksetzen auf offen leert den Namen der besorgenden Person (#311)

## 2026-12-13
- Docs: README beschreibt die nötige Supabase-Auth-Konfiguration (#309)
- Docs: auth-flow.md an Code und Resend-Absender angeglichen (#308)
- Fix: Bilder werden beim Löschen eines Kontos mitgelöscht (#303)
- Docs: database-schema.md an die Migrationen angeglichen (#307)
- Docs: Design-Dokument nennt klassisch als Standardpalette (#306)
- Docs: Datenschutz nennt den Vornamen und seine Anzeige auf der Freigabeseite (#305)
- Docs: Service-Role-Key ist Pflicht, nicht nur für die Teilen-Route (#304)
- Fix: Löschen einer Person leitet nur noch auf eigene Seiten weiter (#300)
- Fix: Ideen können nur noch eigenen Personen und Anlässen zugeordnet werden (#302)
- Fix: Link-Vorschau ruft nur Standard-Ports ab und sperrt weitere reservierte Adressen (#301)
- Fix: Namen und Ideen in Erinnerungs-Mails werden als Text dargestellt (#297)

## 2026-12-12
- Fix: Einstellungsseite hat ein eigenes Lade-Skeleton (#260)
- Fix: Lade-Skeleton der Personenseite zeigt die neue Vorschlagskarte (#259)
- Fix: Sicherheitslücken geschlossen (Rate-Limit-Funktionen, Cron-Secret, Header) (#258)
- Feature: Ideenvorschläge zeigen die fünf passendsten Ideen (#257)
- Feature: Ideenvorschläge aus Interessen, früheren Geschenken und Ideen (#256)
- Feature: Aufgabenbereich auf der Ideenkarte eingeklappt mit Vorschlägen (#254)
- Feature: Aufgaben pro Geschenkidee abhaken (#253)
- Fix: Buttons zeigen beim Absenden einen Ladezustand (#252)

## 2026-12-11
- Fix: Anmeldung bleibt auch nach dem Erneuern der Sitzung geschützt (#251)
- Fix: Übersicht zählt frühere Geschenke nicht mehr als Ideen (#250)

## 2026-12-09
- Fix: Giftwise als Titel im Browser-Tab (#248)
- Fix: Absendername und Kleinschreibung in den Erinnerungsmails (#247)

## 2026-12-07
- Feature: Eigene Anlässe löschen können (#245)

## 2026-12-06
- Docs: Abgabestand und Zusatzfunktion Wichteln klarstellen (#243)
- Docs: Projektstand nach Gesamtliste und Impressum aktualisieren (#242)
- Docs: Datenschutzerklärung aktualisieren (#241)
- Feature: Impressum und Studienprojekt-Hinweis ergänzen (#237)
- Feature: Gesamtliste drucken und als HTML speichern (#238)
- Docs: Projektstand in der README übersichtlicher darstellen (#240)
- Docs: Projektstand und Kontaktadresse aktualisieren (#239)

## 2026-12-03
- Fix: Bild-Upload-Feld beim Bearbeiten einer Idee als erkennbaren Button gestalten (#236)
- Fix: Bearbeiten-Formular einer Idee bleibt nach dem Speichern vorausgefüllt (#235)
- Feature: Eigene Anlässe mit Datum anlegen und bearbeiten (#234)

## 2026-12-02
- Feature: Nächster Weihnachts-Erinnerungstermin im Dashboard (#231)
- Docs: README auf aktuellen Projektstand gebracht (#230)

## 2026-12-01
- Feature: Subtiler Hinweis auf den persönlichen Wichtel-Link (#229)
- Feature: Freier Namens-Beitritt beim Wichteln, Wunsch bearbeiten (#228)

## 2026-11-29
- Feature: Wichteln (Secret-Santa-Verlosung) für Gruppen (#227)
- Docs: README auf den aktuellen Projektstand bringen (#226)

## 2026-11-27
- Fix: Link-Vorschau bei fehlendem Wert nachholen (#225)
- Feature: Automatische Bild-Vorschau vom hinterlegten Link (#224)
- Feature: Bild-Upload bei Ideen (#222)
- Docs: README-Projektstand mit tatsächlichem Codestand abgeglichen (direkter Commit b3d495f, kein PR)

## 2026-11-26
- Fix: Palettenwahl liess sich nach #207 nicht mehr aendern (#221)

## 2026-11-25
- Feature: Standard-Farbdesign auf Klassisch gesetzt und kontoweit gemerkt (#220)
- Feature: Admin-Panel über die Einstellungsseite erreichbar machen (#219)

## 2026-11-24
- Feature: Admin-Account mit Benutzerliste und Loeschfunktion (#217)
- Docs: README auf Weihnachts-Statusübersicht aktualisiert (#216)
- Fix: Eindeutigerer Wortlaut in der Weihnachts-Statusübersicht (#215)
- Feature: Weihnachts-Statusübersicht per E-Mail (#214)
- Docs: README auf aktuellen Projektstand gebracht (#213)

## 2026-11-22
- Feature: Manueller Schalter zum Reduzieren von Bewegung in den Einstellungen (#212)
- Fix: iOS-Statusleiste passt sich jetzt der gewählten Farbpalette an (#211)
- Feature: Monatliche Geburtstagserinnerung per E-Mail und Einstellungsseite (#210)
- Fix: Changelog-Workflow kann nicht nach main pushen (Branch Protection) (#206)
- Fix: Bearbeiten-Formular unsichtbar, Farbmenü und Header auf kleinen Handys (#205)
- Doku: Design-System um Animationen, Skeletons und Navigation ergänzt (#204)
- Fix: Changelog-Workflow lief nie, fehlende Einträge nachgetragen (#203)
- Chore: Mutationstest inkrementell und ohne reine Darstellungsdateien (#202)
- Feature: Design-Überarbeitung: Animationen, Skeleton-Loader, Navigation mit schwebender Tabbar am Handy und neue Seite Geteilte Links (#201)
- Feature: Einheitliches Farbsystem mit wählbaren Paletten, Karten und Buttons (#200)
- Fix: Geschenk-Workflow automatisiert statt manuellem "Als Geschenk übernehmen" (#198)
- Chore: Mutation-Testing läuft jetzt bei jedem PR statt nur wöchentlich (#197)
- Feature: Idee in Geschenk umwandeln + Frühere Geschenke anzeigen (#196)
- Chore: Wöchentliches Mutation-Testing mit Stryker eingerichtet (#195)
- Docs: README ausführlich aktualisiert (#193)
- Feature: Besorgt/offen auf der geteilten Ansicht umschaltbar (#192)

## 2026-11-21
- Feature: Geteilte Ansicht an Wireframe angepasst, Stufe 1 (#190)
- Feature: Personenseite an Wireframe angepasst, Stufe 1 (#189)
- Fix: Erfolgsmeldung nach Passwort-Reset statt stillem Redirect (#188)
- Fix: Passwort-Reset-Link landete auf /dashboard statt bei neuem Passwort (#187)
- Feature: Unbestätigte Konten nach 7 Tagen automatisch löschen (#186)
- Feature: Passwort zurücksetzen umgesetzt (#185)
- Chore: Automatisches Changelog eingerichtet (#184)
- Chore: Repo-Sicherheitseinstellungen geschärft (#181)
- Feature: Täglichen Zeitplaner für Cron-Jobs eingerichtet (#180)
- Feature: Echte Datenschutzerklärung ergänzt (#179)

## 2026-11-18
- Fix: Eingabefelder auf Mobilgeräten mit 16px statt 14px (#177)

## 2026-11-16
- Feature: Header, Nav und Footer zentral im Dashboard-Layout (#175)
- Feature: Layout nutzt auf großen Bildschirmen mehr Breite (#174)
- Fix: Veraltete Erfolgsmeldung nach dem Löschen einer Person (#173)
- Fix: Lösch-Buttons zeigen während des Requests Feedback und sind disabled (#172)
- Fix: Lade-Skeleton für Dashboard und Personenseite ergänzt (#171)
- Feature: Favicon durch Giftwise-Logo ersetzt (#166)
- Feature: Bestehende Geschenkideen lassen sich jetzt bearbeiten (#165)
- Chore: CODEOWNERS ergänzt, damit Reviews gezielt an Jakob gehen (#164)
- Fix: Löschen einer Person führte zu 404 statt Weiterleitung (#163)
- Fix: Formular-Buttons gegen Mehrfachklick absichern (#162)
- Fix: Header-Elemente überlappen sich auf sehr schmalen Viewports (#161)
- Fix: Viewport-Meta-Tag ergänzt gegen dauerhaften Mobile-Zoom (#160)

## 2026-11-02
- Docs: README auf aktuellen Projektstand gebracht (#153)
