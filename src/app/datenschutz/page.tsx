import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export default function DatenschutzPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
        <h1 className="text-2xl font-semibold">Datenschutzerklärung</h1>
        <p className="mt-4 text-muted">
          Hier erfährst du, welche personenbezogenen Daten Giftwise verarbeitet,
          wofür sie verwendet werden und welche Rechte du hast.
        </p>

        <h2 className="mt-8 text-lg font-semibold">1. Verantwortlicher und Kontakt</h2>
        <p className="mt-2 text-muted">
          Verantwortlich für die Datenverarbeitung ist Jakob Höynck. Die
          Postanschrift findest du im <a href="/impressum" className="underline">Impressum</a>.
          Per E-Mail erreichst du mich unter{" "}
          <a href="mailto:kontakt@gift-wise.de" className="underline">kontakt@gift-wise.de</a>.
          Wenn du mir schreibst, verarbeite ich deine Absenderadresse und den
          Inhalt deiner Nachricht, um deine Anfrage zu bearbeiten. IONOS leitet
          eingehende Nachrichten an mein Postfach weiter. Je nach Anliegen
          erfolgt die Verarbeitung nach Art. 6 Abs. 1 lit. b, c oder f DSGVO.
          Das berechtigte Interesse besteht darin, Anfragen zu beantworten.
        </p>

        <h2 className="mt-8 text-lg font-semibold">2. Hosting, Konto und Sicherheit</h2>
        <p className="mt-2 text-muted">
          Beim Aufruf der App verarbeitet Vercel technische Anfragedaten wie
          IP-Adresse, Zeitpunkt und aufgerufene URL. Die Verarbeitung dient
          der Auslieferung der App, der Fehlersuche und dem Schutz vor Missbrauch
          (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
        <p className="mt-2 text-muted">
          Für ein Konto verarbeitet Supabase deine E-Mail-Adresse, den bei der
          Registrierung angegebenen Vornamen, einen
          Passwort-Hash, Sitzungsdaten und Kontoeinstellungen wie die gewählte
          Farbpalette und deine Erinnerungsoptionen. Du erhältst eine E-Mail zur
          Bestätigung deiner Registrierung und kannst per E-Mail dein Passwort
          zurücksetzen. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.
        </p>
        <p className="mt-2 text-muted">
          Zum Schutz vor Missbrauch begrenzt Giftwise unter anderem Anmelde-,
          Registrierungs- und Resetversuche sowie bestimmte Aktionen beim Teilen
          und Wichteln. Dazu erfasst die App die Art und den Zeitpunkt des
          Versuchs sowie eine Kennung, etwa die eingegebene E-Mail-Adresse.
          Das berechtigte Interesse ist der sichere Betrieb (Art. 6 Abs. 1 lit. f DSGVO).
        </p>

        <p className="mt-2 text-muted">
          Als Betreiber kann ich in einem Administrationsbereich die
          E-Mail-Adressen der Konten mit Registrierungsdatum und
          Bestätigungsstatus einsehen und Konten löschen. Als Testkonten
          gekennzeichnete Konten werden in der Liste nicht angezeigt. Das
          berechtigte Interesse ist der sichere Betrieb und die Bearbeitung
          von Kontolöschungen (Art. 6 Abs. 1 lit. f DSGVO).
          Deine gespeicherten Personen und Ideen zeigt dieser Bereich nicht an.
        </p>

        <h2 className="mt-8 text-lg font-semibold">3. Personen, Anlässe und Geschenkideen</h2>
        <p className="mt-2 text-muted">
          Giftwise speichert die von dir angelegten Personen mit Namen und
          optional mit Geburtstag, Interessen und Notizen. Dazu kommen deine
          Anlässe, Geschenkideen, Kaufstatus und der Geschenkverlauf. Die
          Verarbeitung dient deiner Geschenkplanung (Art. 6 Abs. 1 lit. b DSGVO
          für deine eigenen Daten). Informationen über andere Personen stammen
          aus deinen Eingaben. Soweit diese Daten verarbeitet werden, ist das
          berechtigte Interesse, die von dir gewünschte Geschenkplanung und
          Zusammenarbeit zu ermöglichen (Art. 6 Abs. 1 lit. f DSGVO).
          Bitte trage nur dafür erforderliche Angaben ein.
        </p>
        <p className="mt-2 text-muted">
          Du kannst Aufgaben zu Geschenkideen mit eigenem Titel anlegen, zum
          Beispiel „Karte schreiben“, und abhaken. Die Ideenvorschläge auf der
          Personenseite berechnet die App aus den Interessen, früheren
          Geschenken und vorhandenen Ideen dieser Person ohne externen Dienst.
          Dafür werden keine zusätzlichen externen Vorschlags- oder KI-Dienste
          eingebunden; die in Abschnitt 7 genannten Hosting- und Datenbankdienste
          bleiben Bestandteil der App.
        </p>
        <p className="mt-2 text-muted">
          Hochgeladene Geschenkbilder werden bei Supabase gespeichert und können
          von Personen mit der direkten Bild-URL abgerufen werden. Für
          Linkvorschauen ruft der Giftwise-Server die eingegebene URL ab. Beim
          Anzeigen eines externen Vorschaubilds kann dein Browser den
          Bildanbieter direkt kontaktieren. Dabei erhält dieser insbesondere
          die IP-Adresse und die angefragte Bild-URL. Die Vorschau dient dazu,
          verlinkte Geschenkideen leichter zu erkennen (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
        <p className="mt-2 text-muted">
          In der Gesamtliste kannst du deine gespeicherten Angaben als HTML-Datei
          herunterladen oder drucken. Heruntergeladene Dateien werden auf deinem
          Gerät gespeichert und bleiben dort, bis du sie löschst.
        </p>

        <h2 className="mt-8 text-lg font-semibold">4. Freigabelinks und Wichteln</h2>
        <p className="mt-2 text-muted">
          Über einen Freigabelink können Personen ohne Konto die freigegebenen
          Personen mit Namen und Geburtstag (ohne Jahr) sowie deren aktuelle
          Geschenkideen ansehen. Zu jeder Idee sind Titel und Status sowie, sofern vorhanden,
          Anlass, Links, Bilder oder Linkvorschau sichtbar. Bereits verschenkte
          Geschenke werden nicht angezeigt. Besucher:innen können Ideen als
          besorgt oder offen markieren und dabei freiwillig einen Namen
          angeben. Dieser Name ist mit dem Status für andere Besucher:innen
          sichtbar, sodass erkennbar ist, wer eine Idee besorgt hat. Du kannst
          einen Freigabelink jederzeit widerrufen. Auf der Freigabeseite wird
          dein Vorname angezeigt („Vorname hat diese Geschenkideen mit dir
          geteilt“). Er ist damit für alle sichtbar, die den Link kennen, auch
          ohne Konto.
        </p>
        <p className="mt-2 text-muted">
          Beim Wichteln verarbeitet Giftwise Gruppendaten, Teilnehmendennamen,
          optionale Ausschlusspaare, die ausgelosten Zuordnungen und Wunschlisten.
          Namen können von der Gruppenleitung eingetragen oder beim Beitritt
          angegeben werden. Einladungslinks ermöglichen den Beitritt ohne Konto. Wer den
          Einladungslink kennt, sieht den Gruppennamen und die Namen der
          Teilnehmenden.
          Persönliche Zugangslinks zeigen die eigene Zuordnung und ermöglichen
          das Bearbeiten der eigenen Wunschliste. Die Daten dienen der
          Durchführung der gewünschten Freigabe oder Wichtelrunde (Art. 6
          Abs. 1 lit. b DSGVO für das Nutzungsverhältnis). Bei Angaben über
          andere Personen ist das berechtigte Interesse, die gemeinsame
          Geschenkplanung oder Wichtelrunde zu organisieren (Art. 6 Abs. 1
          lit. f DSGVO).
        </p>

        <h2 className="mt-8 text-lg font-semibold">5. Erinnerungen per E-Mail</h2>
        <p className="mt-2 text-muted">
          Für Geburtstags- und Weihnachts-Erinnerungen erhält Resend deine
          E-Mail-Adresse und den Nachrichteninhalt. Geburtstagsmails enthalten
          die Namen und Geburtstage der Personen sowie Titel und Status der
          Geschenkideen. Weihnachtsmails enthalten die Namen der berücksichtigten
          Personen und ihren Besorgungsstatus.
          Die Erinnerungen sind Teil der Geschenkplanung (Art. 6 Abs. 1 lit. b
          DSGVO für den Versand an dich). Bei Angaben zu anderen Personen ist
          das berechtigte Interesse, dich an die von dir erfassten Anlässe zu
          erinnern (Art. 6 Abs. 1 lit. f DSGVO). Beide Mailtypen lassen sich
          in den Einstellungen getrennt deaktivieren. Du kannst auch einzelne
          Personen von Erinnerungen ausschließen.
        </p>

        <h2 className="mt-8 text-lg font-semibold">6. Cookies und Browserspeicher</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>Supabase-Sitzungscookies halten deine Anmeldung aufrecht.</li>
          <li>
            Das Wichtel-Cookie speichert den persönlichen Zugang für die
            jeweilige Gruppe bis zu einem Jahr im Browser.
          </li>
          <li>
            Im lokalen Browserspeicher bleiben Farbschema, Farbpalette und die
            Einstellung für reduzierte Animationen, bis du sie änderst oder
            deine Browserdaten löschst.
          </li>
        </ul>
        <p className="mt-2 text-muted">
          Für den Zugriff auf den Browser gilt § 25 TDDDG. Soweit die
          Speicherung für eine von dir ausdrücklich gewünschte Funktion
          unbedingt erforderlich ist, gilt die Ausnahme des § 25 Abs. 2
          Nr. 2 TDDDG. Die Verarbeitung personenbezogener Sitzungs- und
          Zugangsdaten dient der Bereitstellung der jeweiligen Funktion
          (Art. 6 Abs. 1 lit. b DSGVO).
        </p>

        <h2 className="mt-8 text-lg font-semibold">7. Dienstleister und Drittlandübermittlungen</h2>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-muted">
          <li>
            <strong>Vercel Inc. (USA)</strong> hostet die App. Die
            Serverfunktionen sind für Frankfurt am Main, Deutschland (fra1),
            konfiguriert. Vercel betreibt ein globales Auslieferungsnetz; diese
            Regionseinstellung gilt nicht für alle Dienste und Datenverarbeitungen.
            Anfragedaten und Betriebsprotokolle können weiterhin außerhalb des
            EWR verarbeitet werden. Vercels Vertrag zur Auftragsverarbeitung
            enthält für entsprechende Übermittlungen EU-Standardvertragsklauseln.{" "}
            <a href="https://vercel.com/legal/dpa" className="underline">Vercel-DPA</a>
          </li>
          <li>
            <strong>Supabase Pte. Ltd. (Singapur)</strong> stellt Datenbank,
            Authentifizierung und Bildspeicher bereit. Als Projektregion
            ist Frankfurt am Main, Deutschland, eingestellt. Laut Supabase können
            Verarbeitung und Zugriffe etwa für Support und Betrieb auch in
            Singapur oder den USA stattfinden. Supabase nennt dafür
            EU-Standardvertragsklauseln.{" "}
            <a href="https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq" className="underline">
              Supabase zu Datenstandorten und Übermittlungen
            </a>
          </li>
          <li>
            <strong>IONOS SE (Sitz: Deutschland)</strong> leitet Nachrichten an die
            Kontaktadresse in Abschnitt 1 an mein Postfach weiter und
            verarbeitet dabei Absenderadresse und Inhalt.
          </li>
          <li>
            <strong>Resend (USA)</strong> versendet Erinnerungsmails und die
            Konto-E-Mails von Supabase Auth. Für gift-wise.de ist bei Resend
            die Versandregion EU West (Irland) eingestellt. Resend speichert
            E-Mail-Inhalte und Zustellprotokolle laut eigenen Angaben in den USA.
            Resend nennt EU-Standardvertragsklauseln und
            seine Teilnahme am EU-US Data Privacy Framework.{" "}
            <a href="https://resend.com/security/gdpr" className="underline">
              Resend zur DSGVO
            </a>
          </li>
        </ul>
        <p className="mt-2 text-muted">
          Informationen zu den Garantien für Drittlandübermittlungen und eine
          Kopie der einschlägigen Standardvertragsklauseln (Art. 46 DSGVO)
          kannst du über die Kontaktadresse in Abschnitt 1 anfragen.
        </p>

        <h2 className="mt-8 text-lg font-semibold">8. Speicherdauer und Löschung</h2>
        <p className="mt-2 text-muted">
          Kontodaten und damit verknüpfte Inhalte bleiben grundsätzlich
          gespeichert, solange dein Konto besteht oder bis die jeweiligen
          Inhalte gelöscht werden. Unbestätigte Konten werden beim täglichen
          Bereinigungslauf nach sieben Tagen gelöscht. Bei erfolgreichen
          Prüfungen des Missbrauchsschutzes räumt die Datenbank Einträge auf,
          die älter als 24 Stunden sind.
        </p>
        <p className="mt-2 text-muted">
          Vercel speichert Laufzeitprotokolle im Hobby-Tarif laut Anbieter
          eine Stunde. Supabase gibt für API- und Datenbankprotokolle im
          Free-Tarif einen Tag an. Dieser Supabase-Tarif umfasst keine
          automatischen Datenbank-Backups.
          Resend gibt für seine Tarife Free, Pro und Scale eine Speicherfrist
          von 30 Tagen für E-Mail-Daten und Zustellprotokolle an. Nachrichten
          an die Kontaktadresse bleiben gespeichert, solange sie für die
          Bearbeitung oder aufgrund gesetzlicher Pflichten benötigt werden.
          Wenn du dein Konto löschen lassen möchtest, schreib an die
          Kontaktadresse in Abschnitt 1. Bei der Kontolöschung werden auch
          die von dir hochgeladenen Bilder entfernt. Falls die Bereinigung
          fehlschlägt, wird sie erneut versucht oder manuell abgeschlossen.
        </p>

        <h2 className="mt-8 text-lg font-semibold">9. Deine Rechte</h2>
        <p className="mt-2 text-muted">
          Du kannst unter den jeweiligen gesetzlichen Voraussetzungen
          Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung
          und Datenübertragbarkeit verlangen (Art. 15 bis 20 DSGVO).
          Gegen eine Verarbeitung auf Grundlage berechtigter Interessen
          kannst du aus Gründen deiner besonderen Situation Widerspruch
          einlegen (Art. 21 DSGVO). Diese Rechte gelten auch, wenn eine
          andere Person Angaben über dich eingetragen hat. Du kannst dich
          zudem bei einer Datenschutzaufsichtsbehörde beschweren
          (Art. 77 DSGVO).
        </p>

        <p className="mt-8 text-sm text-muted">Stand 23. Dezember 2026</p>
      </main>
      <SiteFooter />
    </>
  );
}
