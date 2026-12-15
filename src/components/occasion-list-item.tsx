"use client";

import { useActionState, useEffect, useRef } from "react";
import { deleteOccasion } from "@/app/actions/occasions";
import { useRemoveAnimation } from "@/lib/use-remove-animation";
import { monthName } from "@/lib/format";
import { Modal } from "@/components/modal";
import type { EditableOccasion } from "./occasion-form";

export function OccasionListItem({
  occasion,
  onEdit,
}: {
  occasion: EditableOccasion;
  onEdit: (occasion: EditableOccasion) => void;
}) {
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const [state, formAction, isPending] = useActionState(
    deleteOccasion.bind(null, occasion.id),
    undefined,
  );
  const [removeRef, startRemove, cancelRemove] = useRemoveAnimation<HTMLLIElement>();

  // Sicherheitsabfrage als eigenes Popup (Modal-Komponente) statt des
  // nativen window.confirm() - gleiches Muster wie bei GiftItem (sah mit
  // Browser-/OS-Chrome zu fremd im App-Design aus). Schlaegt das Loeschen
  // fehl, kommt der Eintrag zurueck und das Popup oeffnet sich erneut mit
  // der Fehlermeldung.
  const error = state?.error;
  useEffect(() => {
    if (!error) return;
    cancelRemove();
    const dialog = deleteDialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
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
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={() => {
            onEdit(occasion);
          }}
          className="btn btn-secondary btn-sm"
        >
          Bearbeiten
        </button>
        <button
          type="button"
          onClick={() => deleteDialogRef.current?.showModal()}
          className="btn btn-danger-outline btn-sm"
        >
          Löschen
        </button>
      </div>

      <Modal dialogRef={deleteDialogRef} title="Anlass löschen">
        <p className="text-sm">„{occasion.name}“ wirklich löschen?</p>
        {error && <p className="anim-in mt-2 text-xs text-danger">{error}</p>}
        <div className="mt-4 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => deleteDialogRef.current?.close()}
            className="btn btn-secondary btn-sm"
          >
            Abbrechen
          </button>
          <form
            action={formAction}
            onSubmit={() => {
              deleteDialogRef.current?.close();
              startRemove();
            }}
          >
            <button type="submit" disabled={isPending} className="btn btn-danger btn-sm">
              {isPending ? "Wird gelöscht …" : "Löschen"}
            </button>
          </form>
        </div>
      </Modal>
    </li>
  );
}
