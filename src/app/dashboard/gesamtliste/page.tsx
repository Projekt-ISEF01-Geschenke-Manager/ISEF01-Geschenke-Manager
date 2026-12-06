import Link from "next/link";
import { Download, TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print-button";
import {
  FullListLoadError,
  fullListDate,
  loadFullList,
  type FullListIdea,
  type FullListPastGift,
  type FullListPerson,
} from "@/lib/full-list";

export const instant = false;

// Gedaempfter Text: am Bildschirm das Token text-muted, im Druck
// dunkelgrau auf weiss (auch im Dark-Mode und bei jeder Palette).
const MUTED = "text-muted print:text-black/70";

function IdeaList({ ideas }: { ideas: FullListIdea[] }) {
  if (ideas.length === 0) {
    return <p className={`text-sm ${MUTED}`}>Keine offenen Ideen.</p>;
  }
  return (
    <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
      {ideas.map((idea, index) => (
        <li key={index} className="[overflow-wrap:anywhere]">
          <strong>{idea.title}</strong>{" "}
          <span className={MUTED}>
            ({idea.occasion ?? "Ohne Anlass"} · {idea.status})
          </span>
          {/* link ist in loadFullList schon per isValidHttpUrl geprueft */}
          {idea.link && (
            <a
              href={idea.link}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-accent underline print:text-black"
            >
              {idea.link}
            </a>
          )}
          {idea.note && <span className={`block ${MUTED}`}>{idea.note}</span>}
        </li>
      ))}
    </ul>
  );
}

function PastGiftList({ gifts }: { gifts: FullListPastGift[] }) {
  if (gifts.length === 0) {
    return <p className={`text-sm ${MUTED}`}>Noch keine Geschenke festgehalten.</p>;
  }
  return (
    <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
      {gifts.map((gift, index) => (
        <li key={index} className="[overflow-wrap:anywhere]">
          <strong>{gift.title}</strong>{" "}
          <span className={MUTED}>
            ({[gift.occasion ?? "Ohne Anlass", gift.date].filter(Boolean).join(" · ")})
          </span>
          {gift.note && <span className={`block ${MUTED}`}>{gift.note}</span>}
        </li>
      ))}
    </ul>
  );
}

// A11: alle Personen mit Ideen und frueheren Geschenken auf einer Seite -
// zum Ansehen, Drucken (Klassen mit "print:" gelten nur im Druck) und als
// HTML-Datei zum Speichern (export/route.ts). Header, Navigation und Footer
// kommen aus dashboard/layout.tsx.
export default async function FullListPage() {
  const { supabase } = await requireUser();
  // Nur loadFullList im try/catch: requireUser leitet per redirect() weiter,
  // und das ist intern ebenfalls ein Fehler, der nicht abgefangen werden darf.
  // null = Laden fehlgeschlagen -> Hinweis statt Liste, keine Buttons.
  let people: FullListPerson[] | null;
  try {
    people = await loadFullList(supabase);
  } catch (error) {
    if (!(error instanceof FullListLoadError)) throw error;
    people = null;
  }
  const today = fullListDate(new Date()).display;

  return (
    <main className="mx-auto flex w-full max-w-[1140px] flex-1 flex-col gap-7 px-6 pt-8 pb-14 print:max-w-none print:gap-4 print:bg-white print:p-0 print:text-black">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[34px] font-bold text-h1 print:text-2xl print:text-black">
            Gesamtliste
          </h1>
          <p className={`text-sm ${MUTED}`}>
            Stand: {today}
            {people && ` · ${people.length} ${people.length === 1 ? "Person" : "Personen"}`}
          </p>
        </div>
        {people && (
          <div className="flex flex-wrap gap-3 print:hidden">
            {/* Normales <a> statt <Link>: die Adresse liefert eine Datei zum
                Herunterladen, keine Seite. */}
            <a href="/dashboard/gesamtliste/export" className="btn btn-outline">
              <Download className="h-4 w-4 shrink-0" />
              Als HTML-Datei speichern
            </a>
            <PrintButton />
          </div>
        )}
      </div>

      {people === null ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-danger-line bg-danger-bg px-4 py-3 text-sm text-danger"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          Die Gesamtliste konnte gerade nicht geladen werden. Bitte lade die Seite neu.
        </p>
      ) : people.length === 0 ? (
        <div className="surface-dashed flex flex-col items-start gap-3 rounded-2xl p-6">
          <p className={`text-sm ${MUTED}`}>Noch keine Personen angelegt.</p>
          <Link href="/dashboard" className="btn btn-primary btn-sm print:hidden">
            Zur Übersicht – Person anlegen
          </Link>
        </div>
      ) : (
        people.map((person) => (
          <section
            key={person.id}
            aria-labelledby={`person-${person.id}`}
            className="surface reveal flex break-inside-avoid flex-col gap-1 rounded-2xl p-6 print:rounded-none print:border-x-0 print:border-b-0 print:border-black/20 print:bg-white print:px-0 print:shadow-none"
          >
            <h2
              id={`person-${person.id}`}
              className="text-xl font-bold text-heading print:text-black"
            >
              {person.name}
            </h2>
            {person.birthday && (
              <p className={`text-sm ${MUTED}`}>Geburtstag: {person.birthday}</p>
            )}
            {person.interests.length > 0 && (
              <p className={`text-sm ${MUTED}`}>Interessen: {person.interests.join(", ")}</p>
            )}
            {person.notes && (
              <p className={`text-sm ${MUTED} [overflow-wrap:anywhere]`}>Notizen: {person.notes}</p>
            )}

            <h3 className="mt-3 text-sm font-semibold">Ideen ({person.ideas.length})</h3>
            <IdeaList ideas={person.ideas} />

            <h3 className="mt-3 text-sm font-semibold">
              Frühere Geschenke ({person.pastGifts.length})
            </h3>
            <PastGiftList gifts={person.pastGifts} />
          </section>
        ))
      )}
    </main>
  );
}
