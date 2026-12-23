"use client";

import { useActionState, useEffect, useRef } from "react";
import { addPastGift, type PastGiftFormState } from "@/app/actions/gifts";
import { Modal } from "@/components/modal";
import { PastGiftFields } from "@/components/past-gift-fields";
import { PreviousGiftItem, type PreviousGift } from "@/components/previous-gift-item";

type Occasion = { id: string; name: string };

// Geschenke zu Geburtstag/Weihnachten rutschen automatisch hierher (#21,
// taeglicher convert-past-gifts-Job), sobald der Anlass vorbei ist. "+
// Geschenk nachtragen" ist der manuelle Weg fuer alles, was der Job nicht
// automatisch erfassen kann: eigene Anlaesse/"ohne Anlass" (kein festes
// Datum) oder Geschenke von vor der Nutzung der App.
export function PreviousGiftsCard({
  personId,
  personName,
  occasions,
  gifts,
}: {
  personId: string;
  personName: string;
  occasions: Occasion[];
  gifts: PreviousGift[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, formAction, isPending] = useActionState<
    PastGiftFormState,
    FormData
  >(addPastGift.bind(null, personId), undefined);

  useEffect(() => {
    if (state?.success) {
      dialogRef.current?.close();
    }
  }, [state]);

  return (
    <div className="surface reveal rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Frühere Geschenke</h2>
        <button
          type="button"
          onClick={() => dialogRef.current?.showModal()}
          className="btn btn-secondary btn-sm"
        >
          + Geschenk nachtragen
        </button>
      </div>

      {gifts.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          Noch keine früheren Geschenke für {personName}.
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {gifts.map((gift) => (
            <PreviousGiftItem key={gift.id} gift={gift} occasions={occasions} />
          ))}
        </ul>
      )}

      <Modal dialogRef={dialogRef} title="Geschenk nachtragen">
        <form action={formAction} className="flex flex-col gap-3">
          <PastGiftFields occasions={occasions} values={state?.values} />
          {state?.error && (
            <p className="anim-in text-xs text-danger">
              {state.error}
            </p>
          )}
          <div className="mt-1 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="btn btn-secondary btn-sm"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="btn btn-primary btn-sm"
            >
              {isPending ? "…" : "Hinzufügen"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
