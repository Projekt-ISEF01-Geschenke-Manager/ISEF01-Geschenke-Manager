import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

// Titel im Browser-Tab nur fuer diese Seite.
export const metadata: Metadata = {
  title: "Impressum – Geschenke-Manager",
};

// VORLAGE (Issue #76): Alle Angaben in [eckigen Klammern] sind Platzhalter.
// Welche echten Angaben hier stehen, klaert das Team (ggf. mit dem Tutor).
// Erst danach darf der PR in main gemergt werden, denn main ist die
// Live-Seite auf gift-wise.de. Die Datenschutzerklaerung verweist fuer die
// verantwortliche Stelle auf diese Seite.
export default function ImpressumPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
        <h1 className="text-2xl font-semibold">Impressum</h1>

        <section className="rounded-xl border border-accent bg-accent-soft p-4">
          <h2 className="font-semibold">Hinweis: Studienprojekt</h2>
          <p className="mt-1">
            Diese Anwendung ist ein Studienprojekt im Kurs „Projekt Software Engineering“
            (ISEF01) der IU Internationale Hochschule. Sie wird nicht kommerziell betrieben und
            dient ausschließlich Demonstrationszwecken. Bitte trage zu Personen und
            Geschenkideen nur fiktive Daten ein.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Angaben gemäß § 5 DDG</h2>
          <p>
            [Vorname Nachname]
            <br />
            [Straße Hausnummer]
            <br />
            [PLZ Ort]
          </p>
          <p>
            [Vorname Nachname]
            <br />
            [Straße Hausnummer]
            <br />
            [PLZ Ort]
          </p>
          <p>
            [Vorname Nachname]
            <br />
            [Straße Hausnummer]
            <br />
            [PLZ Ort]
          </p>
        </section>

        <section className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Kontakt</h2>
          <p>E-Mail: [E-Mail-Adresse]</p>
        </section>

        <section className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Haftung für Inhalte</h2>
          <p>
            Die Inhalte dieser Anwendung wurden mit Sorgfalt erstellt. Für die Richtigkeit,
            Vollständigkeit und Aktualität der Inhalte können wir jedoch keine Gewähr übernehmen.
            Für Inhalte, die Nutzer:innen selbst eintragen, sind diese selbst verantwortlich.
          </p>
        </section>

        <section className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Haftung für Links</h2>
          <p>
            Zu Geschenkideen können Links auf fremde Internetseiten gespeichert werden. Auf deren
            Inhalte haben wir keinen Einfluss. Für die Inhalte dieser Seiten sind ausschließlich
            deren Betreiber verantwortlich.
          </p>
        </section>

        <section className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Urheberrecht</h2>
          <p>
            Die von uns erstellten Inhalte und Werke dieser Anwendung unterliegen dem deutschen
            Urheberrecht. Eine Verwendung außerhalb der Grenzen des Urheberrechts bedarf der
            Zustimmung der jeweiligen Autor:innen.
          </p>
        </section>

        <section className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Datenschutz</h2>
          <p>
            Informationen zum Umgang mit personenbezogenen Daten findest du in der{" "}
            <Link href="/datenschutz" className="underline">
              Datenschutzerklärung
            </Link>
            .
          </p>
        </section>

        <p className="text-sm text-muted">Stand: Dezember 2026</p>
      </main>
      <SiteFooter />
    </>
  );
}