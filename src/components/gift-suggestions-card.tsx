"use client";

import { useActionState } from "react";
import { createGift } from "@/app/actions/gifts";
import type { GiftSuggestion } from "@/lib/gift-suggestions";

// Eine Zeile mit eigenem Formularzustand: nur der angeklickte Vorschlag
// wird gesperrt und zeigt Ladetext bzw. Fehler.
function SuggestionRow({
  personId,
  suggestion,
}: {
  personId: string;
  suggestion: GiftSuggestion;
}) {
  const [state, formAction, isPending] = useActionState(createGift, undefined);

  return (
    <li>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm break-words">{suggestion.title}</p>
          <p className="text-xs text-muted">{suggestion.reason}</p>
        </div>
        <form action={formAction} className="shrink-0">
          <input type="hidden" name="personId" value={personId} />
          <input type="hidden" name="title" value={suggestion.title} />
          <button type="submit" disabled={isPending} className="btn btn-outline btn-sm">
            {isPending ? "Wird übernommen …" : "+ Übernehmen"}
          </button>
        </form>
      </div>
      {state?.error && <p className="anim-in mt-1 text-xs text-danger">{state.error}</p>}
    </li>
  );
}

// Vorschlaege fuer die Person (#85). "Übernehmen" legt die Idee wie eine
// Schnelleingabe an (createGift); danach laedt die Seite neu und der
// Vorschlag verschwindet, weil er nun schon als Idee existiert.
export function GiftSuggestionsCard({
  personId,
  personName,
  suggestions,
}: {
  personId: string;
  personName: string;
  suggestions: GiftSuggestion[];
}) {
  return (
    <div className="surface reveal rounded-2xl p-6">
      <h2 className="text-lg font-semibold">Vorschläge für {personName}</h2>
      <p className="mt-1 text-sm text-muted">
        Aus Interessen, früheren Geschenken und vorhandenen Ideen, ohne das, was schon erfasst
        ist. Mit „Übernehmen“ landet ein Vorschlag in der Ideenliste.
      </p>
      {suggestions.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          Gerade fällt uns nichts Neues ein. Neue Interessen oder Geschenke bringen mehr Vorschläge.
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {suggestions.map((suggestion) => (
            <SuggestionRow key={suggestion.title} personId={personId} suggestion={suggestion} />
          ))}
        </ul>
      )}
    </div>
  );
}
