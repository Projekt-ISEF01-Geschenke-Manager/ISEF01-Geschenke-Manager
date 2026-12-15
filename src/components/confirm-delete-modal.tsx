"use client";

import { useEffect, useRef } from "react";
import { Modal } from "@/components/modal";

// Sicherheitsabfrage vor dem Löschen als eigenes Popup (Modal-Komponente)
// statt des nativen window.confirm(), das mit Browser-/OS-Chrome zu fremd im
// App-Design aussieht (gleiches Muster wie bei GiftItem/OccasionListItem,
// #287). Die Komponente bringt den Auslöser-Button mit; schlägt das Löschen
// fehl (error gesetzt), öffnet sich das Popup erneut mit der Fehlermeldung.
export function ConfirmDeleteModal({
  title,
  message,
  triggerLabel = "Löschen",
  pendingLabel = "Wird gelöscht …",
  triggerClassName = "btn btn-danger-outline btn-sm",
  formAction,
  isPending,
  error,
  onConfirm,
}: {
  title: string;
  message: string;
  triggerLabel?: string;
  pendingLabel?: string;
  triggerClassName?: string;
  formAction: (formData: FormData) => void;
  isPending: boolean;
  error?: string;
  // Läuft beim Bestätigen, z. B. um die Entfernen-Animation zu starten.
  onConfirm?: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (isPending || !error) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [error, isPending]);

  return (
    <>
      <button
        type="button"
        disabled={isPending}
        onClick={() => dialogRef.current?.showModal()}
        className={triggerClassName}
      >
        {isPending ? pendingLabel : triggerLabel}
      </button>
      <Modal dialogRef={dialogRef} title={title}>
        <p className="text-sm">{message}</p>
        {error && <p role="alert" className="anim-in mt-2 text-xs text-danger">{error}</p>}
        <div className="mt-4 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="btn btn-secondary btn-sm"
          >
            Abbrechen
          </button>
          <form
            action={formAction}
            onSubmit={() => {
              dialogRef.current?.close();
              onConfirm?.();
            }}
          >
            <button type="submit" disabled={isPending} className="btn btn-danger btn-sm">
              {isPending ? pendingLabel : triggerLabel}
            </button>
          </form>
        </div>
      </Modal>
    </>
  );
}
