"use client";

import { useActionState, useEffect, useEffectEvent, useState } from "react";
import {
  deletePastGift,
  updatePastGift,
  type PastGiftFormState,
} from "@/app/actions/gifts";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { PastGiftFields } from "@/components/past-gift-fields";
import { formatGiftDate } from "@/lib/format";
import { canAnimate } from "@/lib/motion";
import { useRemoveAnimation } from "@/lib/use-remove-animation";

export type PreviousGift = {
  id: string;
  title: string;
  description: string | null;
  occasion_id: string | null;
  occasion_name: string | null;
  gift_date: string;
};

type Occasion = { id: string; name: string };

export function PreviousGiftItem({
  gift,
  occasions,
}: {
  gift: PreviousGift;
  occasions: Occasion[];
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [deleteState, deleteAction, isDeletePending] = useActionState(
    deletePastGift.bind(null, gift.id),
    undefined,
  );
  const [removeRef, startRemove, cancelRemove] = useRemoveAnimation<HTMLLIElement>();

  // Schlaegt das Loeschen fehl, kommt der Eintrag zurueck; die Meldung zeigt
  // das ConfirmDeleteModal. Haengt am ganzen State statt am Fehlertext,
  // damit auch ein zweiter Fehlversuch mit derselben Meldung greift.
  useEffect(() => {
    if (deleteState?.error) cancelRemove();
  }, [deleteState, cancelRemove]);

  return (
    <li
      ref={removeRef}
      className={`surface reveal rounded-2xl p-4 ${savedFlash ? "card-saved" : ""}`}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget && event.animationName === "card-saved") {
          setSavedFlash(false);
        }
      }}
    >
      {isEditing ? (
        <EditPastGiftForm
          gift={gift}
          occasions={occasions}
          onSaved={() => {
            setIsEditing(false);
            setSavedFlash(true);
          }}
          onCancel={() => {
            setIsEditing(false);
          }}
        />
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="font-semibold break-words">{gift.title}</p>
            <p className="mt-1 text-sm text-muted">
              {gift.occasion_name ?? "Ohne Anlass"} ·{" "}
              {formatGiftDate(gift.gift_date)}
            </p>
            {gift.description && (
              <p className="mt-1.5 text-sm break-words text-muted">
                {gift.description}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setIsEditing(true);
              }}
              className="btn btn-secondary btn-sm"
            >
              Bearbeiten
            </button>
            <ConfirmDeleteModal
              title="Geschenk löschen"
              message={`„${gift.title}“ wirklich löschen?`}
              formAction={deleteAction}
              isPending={isDeletePending}
              error={deleteState?.error}
              onConfirm={startRemove}
            />
          </div>
        </div>
      )}
    </li>
  );
}

// Eigene Komponente, damit Eingaben und Fehlermeldung beim Abbrechen
// verschwinden und das Formular immer mit den gespeicherten Werten oeffnet.
function EditPastGiftForm({
  gift,
  occasions,
  onSaved,
  onCancel,
}: {
  gift: PreviousGift;
  occasions: Occasion[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [closing, setClosing] = useState(false);
  const [shake, setShake] = useState(false);
  const [state, formAction, isPending] = useActionState<PastGiftFormState, FormData>(
    updatePastGift.bind(null, gift.id),
    undefined,
  );

  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state?.error) setShake(true);
  }

  // Erst einklappen, wenn das Ergebnis uebernommen ist - dann stehen auch
  // schon die neuen Werte im (neu geladenen) gift-Objekt.
  const onSavedEvent = useEffectEvent(onSaved);
  useEffect(() => {
    if (state?.success) onSavedEvent();
  }, [state]);

  return (
    <form
      action={formAction}
      className={`form-stagger flex flex-col gap-3 ${closing ? "form-out" : ""} ${shake ? "form-shake" : ""}`}
      onAnimationEnd={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.animationName === "form-out") {
          onCancel();
        } else if (event.animationName === "form-shake") {
          setShake(false);
        }
      }}
    >
      <PastGiftFields
        occasions={occasions}
        values={
          state?.values ?? {
            title: gift.title,
            occasionId: gift.occasion_id ?? "",
            giftDate: gift.gift_date,
            description: gift.description ?? "",
          }
        }
      />
      {state?.error && (
        <p role="alert" className="anim-in text-xs text-danger">
          {state.error}
        </p>
      )}
      <div className="flex gap-3">
        <button type="submit" disabled={isPending} className="btn btn-primary btn-sm">
          {isPending ? "Speichert …" : "Speichern"}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            if (canAnimate()) {
              setClosing(true);
            } else {
              onCancel();
            }
          }}
          className="btn btn-secondary btn-sm"
        >
          Abbrechen
        </button>
      </div>
    </form>
  );
}
