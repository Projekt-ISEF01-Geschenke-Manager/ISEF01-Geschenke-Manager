"use client";

import { useActionState } from "react";
import { Gift, Heart, Lightbulb, Plus, Sparkles, type LucideIcon } from "lucide-react";
import { createGift } from "@/app/actions/gifts";
import type { GiftSuggestion, SuggestionSource } from "@/lib/gift-suggestions";

// Symbol je Quelle: Interesse, frueheres Geschenk, vorhandene Idee, allgemein.
const SOURCE_ICONS: Record<SuggestionSource, LucideIcon> = {
  interest: Heart,
  past: Gift,
  idea: Lightbulb,
  general: Sparkles,
};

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
  const Icon = SOURCE_ICONS[suggestion.source];

  return (
    <li className="reveal rounded-xl border border-line bg-inner px-3 py-2.5">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent"
        >
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium break-words">{suggestion.title}</p>
          {suggestion.source !== "general" && (
            <p className="text-xs text-muted">{suggestion.reason}</p>
          )}
        </div>
        <form action={formAction} className="shrink-0">
          <input type="hidden" name="personId" value={personId} />
          <input type="hidden" name="title" value={suggestion.title} />
          <button
            type="submit"
            disabled={isPending}
            aria-label={`„${suggestion.title}“ als Idee übernehmen`}
            className="btn btn-outline btn-sm"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            {isPending ? "Wird übernommen …" : "Übernehmen"}
          </button>
        </form>
      </div>
      {state?.error && <p className="anim-in mt-2 text-xs text-danger">{state.error}</p>}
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
  const personal = suggestions.filter((s) => s.source !== "general");
  const general = suggestions.filter((s) => s.source === "general");

  return (
    <div className="surface reveal rounded-2xl p-6">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent"
        >
          <Sparkles className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg leading-tight font-semibold">Vorschläge für {personName}</h2>
          <p className="text-sm text-muted">
            Aus Interessen, früheren Geschenken und Ideen. Ein Klick legt sie als Idee an.
          </p>
        </div>
      </div>

      {suggestions.length === 0 && (
        <p className="mt-4 text-sm text-muted">
          Gerade fällt uns nichts Neues ein. Neue Interessen oder Geschenke bringen mehr Vorschläge.
        </p>
      )}

      {personal.length > 0 && (
        <ul className="mt-5 flex flex-col gap-2">
          {personal.map((suggestion) => (
            <SuggestionRow key={suggestion.title} personId={personId} suggestion={suggestion} />
          ))}
        </ul>
      )}

      {general.length > 0 && (
        <section className="mt-5">
          <h3 className="text-xs font-semibold tracking-wide text-muted">Allgemeine Ideen</h3>
          {personal.length === 0 && (
            <p className="mt-1 text-xs text-muted">
              Trage Interessen ein, dann passen die Vorschläge besser zu {personName}.
            </p>
          )}
          <ul className="mt-2 flex flex-col gap-2">
            {general.map((suggestion) => (
              <SuggestionRow key={suggestion.title} personId={personId} suggestion={suggestion} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
