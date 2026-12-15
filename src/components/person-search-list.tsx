"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { initials } from "@/lib/format";

export type PersonCard = {
  id: string;
  name: string;
  birthday: string | null;
  interests: string[];
  ideaCount: number;
  purchasedCount: number;
};

// Sucheingabe filtert clientseitig (alle Personen sind schon geladen,
// kein eigener Request je Tastendruck noetig). Ueberschrift + Suchfeld in
// einer Zeile, Personenkarten mit Avatar/Chevron als Grid - nach
// Design-Vorgabe (Screenshot, 31.10.2026). onAddPerson oeffnet dasselbe
// Popup wie der "+ Person anlegen"-Button oben auf der Seite (zweiter Weg,
// eine Person anzulegen).
export function PersonSearchList({
  people,
  onAddPerson,
}: {
  people: PersonCard[];
  onAddPerson: () => void;
}) {
  const [query, setQuery] = useState("");
  const filtered = people.filter((person) =>
    person.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div id="personen" className="flex min-w-0 scroll-mt-24 flex-[999] basis-[560px] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-heading">
          Deine Personen {people.length > 0 ? `(${people.length})` : ""}
        </h2>
        {people.length > 0 && (
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            placeholder="Person suchen …"
            className="h-12 w-[260px] max-w-full rounded-xl border border-input-border bg-input-bg px-4 text-base text-text placeholder:text-muted focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-hidden sm:text-[15px]"
          />
        )}
      </div>

      {people.length === 0 && (
        <p className="text-sm text-muted">Lege deine erste Person an.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {people.length > 0 && filtered.length === 0 && (
          <p className="text-sm text-muted sm:col-span-2 2xl:col-span-3">
            Keine Person gefunden.
          </p>
        )}

        {filtered.map((person) => (
          <Link
            key={person.id}
            href={`/dashboard/personen/${person.id}`}
            className="flex items-center gap-3 surface reveal surface-interactive rounded-2xl p-4"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-avatar text-sm font-bold text-text">
              {initials(person.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-heading">{person.name}</p>
              {person.birthday && (
                <p className="text-xs text-muted">Geburtstag: {person.birthday}</p>
              )}
              {person.interests.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {person.interests.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-tag-border px-2 py-0.5 text-xs text-tag-text"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              <p className="mt-1 text-xs text-text">
                {person.ideaCount} {person.ideaCount === 1 ? "Idee" : "Ideen"} ·{" "}
                {person.purchasedCount}{" "}
                {person.purchasedCount === 1 ? "Geschenk" : "Geschenke"}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
          </Link>
        ))}

        <button
          type="button"
          onClick={onAddPerson}
          className="flex min-h-[90px] items-center justify-center surface-dashed rounded-2xl p-4 text-sm font-medium text-accent"
        >
          + Person anlegen
        </button>
      </div>
    </div>
  );
}
