"use client";

import { useActionState, useEffect } from "react";
import { deleteOccasion } from "@/app/actions/occasions";
import { useRemoveAnimation } from "@/lib/use-remove-animation";
import { monthName } from "@/lib/format";
import type { EditableOccasion } from "./occasion-form";

export function OccasionListItem({
  occasion,
  onEdit,
}: {
  occasion: EditableOccasion;
  onEdit: (occasion: EditableOccasion) => void;
}) {
  const [state, formAction, isPending] = useActionState(
    deleteOccasion.bind(null, occasion.id),
    undefined,
  );
  const [removeRef, startRemove, cancelRemove] = useRemoveAnimation<HTMLLIElement>();

  // Schlaegt das Loeschen fehl, kommt der Eintrag wieder zurueck (gleiches
  // Muster wie SharedLinkItem).
  const error = state?.error;
  useEffect(() => {
    if (error) cancelRemove();
  }, [error, cancelRemove]);

  return (
    <li
      ref={removeRef}
      className="flex items-center justify-between gap-3 border-b border-rule py-3 last:border-b-0"
    >
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-text">{occasion.name}</p>
        <p className="text-[13px] text-muted">
          {occasion.recurringDay && occasion.recurringMonth
            ? `${occasion.recurringDay}. ${monthName(occasion.recurringMonth)}`
            : "Kein Datum, bitte ergänzen"}
        </p>
        {error && <p className="anim-in mt-1 text-xs text-danger">{error}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={() => onEdit(occasion)}
          className="btn btn-secondary btn-sm"
        >
          Bearbeiten
        </button>
        <form
          action={formAction}
          onSubmit={(event) => {
            if (!confirm(`"${occasion.name}" wirklich löschen?`)) {
              event.preventDefault();
              return;
            }
            startRemove();
          }}
        >
          <button type="submit" disabled={isPending} className="btn btn-danger-outline btn-sm">
            {isPending ? "Wird gelöscht …" : "Löschen"}
          </button>
        </form>
      </div>
    </li>
  );
}
