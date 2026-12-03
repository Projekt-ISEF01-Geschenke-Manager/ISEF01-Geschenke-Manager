"use client";

import { useTransition, useActionState, useState, useRef, useEffect } from "react";
import { useRemoveAnimation } from "@/lib/use-remove-animation";
import { GiftLink } from "@/components/gift-link";
import { canAnimate } from "@/lib/motion";
import { useStatusAnimation } from "@/lib/use-status-animation";
import { Circle, CheckCircle2, ChevronDown, Undo2 } from "lucide-react";
import {
  setGiftStatus,
  deleteGift,
  updateGift,
  type GiftStatus,
  type GiftFormState,
} from "@/app/actions/gifts";
import { Modal } from "@/components/modal";
import { MAX_GIFT_IMAGE_BYTES } from "@/lib/gift-image";

export type Gift = {
  id: string;
  title: string;
  link: string | null;
  image_url: string | null;
  link_preview_url: string | null;
  status: string;
  occasion_id: string | null;
  occasion_name: string | null;
};

type Occasion = { id: string; name: string };

export function GiftItem({
  gift,
  occasions,
}: {
  gift: Gift;
  occasions: Occasion[];
}) {
  const [isPending, startTransition] = useTransition();
  const [isEditing, setIsEditing] = useState(false);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const [deleteState, deleteAction, isDeletePending] = useActionState(
    deleteGift.bind(null, gift.id),
    undefined,
  );
  const [updateState, updateAction] = useActionState<GiftFormState, FormData>(
    updateGift.bind(null, gift.id),
    {
      values: {
        personId: "",
        title: gift.title,
        link: gift.link ?? "",
        occasionId: gift.occasion_id ?? "",
      },
    },
  );
  const isPurchased = gift.status === "purchased";
  const statusAnimation = useStatusAnimation(isPurchased);
  const [removeRef, startRemove, cancelRemove] = useRemoveAnimation<HTMLLIElement>();

  // Schlaegt das Loeschen fehl: Karte kommt zurueck, Popup mit Fehlermeldung
  // oeffnet sich wieder.
  const deleteError = deleteState?.error;
  useEffect(() => {
    if (!deleteError) return;
    cancelRemove();
    const dialog = deleteDialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [deleteError, cancelRemove]);

  // Formular nach erfolgreichem Speichern wieder einklappen - zeigt dann
  // die aktualisierten Werte aus dem (neu geladenen) gift-Objekt an. Direkt
  // waehrend des Renders statt in einem Effect angepasst (React-Pattern
  // "Adjusting state when a prop changes"), weil set-state-in-effect sonst
  // unnoetig eine zusaetzliche Render-Kaskade ausloest.
  const [lastUpdateState, setLastUpdateState] = useState(updateState);
  const [closing, setClosing] = useState(false);
  const [shake, setShake] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  // Clientseitige Vorab-Pruefung (Review-Fund): Dateien ueber dem Next.js-
  // bodySizeLimit (next.config.ts) wuerden sonst schon vor updateGift() mit
  // einem haesslichen Fehler abgelehnt, statt mit der gewohnten Meldung.
  // Blockiert zusaetzlich das Abschicken, bis ein gueltiges Bild ausgewaehlt
  // oder die Auswahl entfernt wird.
  const [imageError, setImageError] = useState<string | null>(null);
  const [imageFileName, setImageFileName] = useState<string | null>(null);
  if (updateState !== lastUpdateState) {
    setLastUpdateState(updateState);
    if (updateState?.success && isEditing) {
      setIsEditing(false);
      setSavedFlash(true);
    } else if (updateState?.error) {
      setShake(true);
    }
  }

  function toggleStatus() {
    const next: GiftStatus = isPurchased ? "idea" : "purchased";
    startTransition(() => {
      setGiftStatus(gift.id, next);
    });
  }

  if (isEditing) {
    return (
      <li className="surface reveal rounded-2xl p-4">
        <form
          action={updateAction}
          encType="multipart/form-data"
          onSubmit={(event) => {
            if (imageError) {
              event.preventDefault();
            }
          }}
          className={`form-stagger flex flex-col gap-2 ${closing ? "form-out" : ""} ${shake ? "form-shake" : ""}`}
          onAnimationEnd={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.animationName === "form-out") {
              setClosing(false);
              setIsEditing(false);
            } else if (event.animationName === "form-shake") {
              setShake(false);
            }
          }}
        >
          <input
            type="text"
            name="title"
            required
            placeholder="Titel der Idee"
            defaultValue={updateState?.values?.title ?? gift.title}
            className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-2.5 py-1.5 text-base sm:text-sm"
          />
          <input
            type="url"
            name="link"
            placeholder="https://…"
            defaultValue={updateState?.values?.link ?? gift.link ?? ""}
            className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-2.5 py-1.5 text-base sm:text-sm"
          />
          {/* Natives Datei-Feld bleibt erhalten (Groessen-Pruefung,
              FormData-Eintrag) - visuell per "peer"+sr-only hinter einem
              erkennbaren btn-Button versteckt (gleiches Muster wie die
              Personen-Auswahl in share-link-form.tsx). Vorher sah das
              Feld wie ein Texteingabefeld statt wie ein Button aus
              (Issue #232). */}
          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer">
              <input
                type="file"
                name="image"
                aria-label="Bild"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file && file.size > MAX_GIFT_IMAGE_BYTES) {
                    setImageError("Das Bild darf höchstens 4 MB groß sein.");
                    setImageFileName(null);
                    event.target.value = "";
                  } else {
                    setImageError(null);
                    setImageFileName(file?.name ?? null);
                  }
                }}
                className="peer sr-only"
              />
              <span className="btn btn-secondary btn-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring">
                Bild auswählen
              </span>
            </label>
            <span className="truncate text-xs text-muted">
              {imageFileName ?? "Kein Bild ausgewählt"}
            </span>
          </div>
          {imageError ? (
            <p className="anim-in text-xs text-danger">{imageError}</p>
          ) : (
            <p className="text-xs text-muted">JPEG, PNG, WebP oder GIF, max. 4 MB.</p>
          )}
          <div className="relative">
            <select
              name="occasionId"
              defaultValue={updateState?.values?.occasionId ?? gift.occasion_id ?? ""}
              className="w-full appearance-none rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-2.5 py-1.5 pr-9 text-base sm:text-sm"
            >
              <option value="">Ohne Anlass</option>
              {occasions.map((occasion) => (
                <option key={occasion.id} value={occasion.id}>
                  {occasion.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted" />
          </div>
          {updateState?.error && (
            <p className="anim-in text-xs text-danger">
              {updateState.error}
            </p>
          )}
          <div className="flex gap-3">
            <button
              type="submit"
              className="btn btn-primary btn-sm"
            >
              Speichern
            </button>
            <button
              type="button"
              onClick={() => {
                if (canAnimate()) {
                  setClosing(true);
                } else {
                  setIsEditing(false);
                }
              }}
              className="btn btn-secondary btn-sm"
            >
              Abbrechen
            </button>
          </div>
        </form>
      </li>
    );
  }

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
      {/* Stapelt auf Mobile (Bild+Titel oben, Aktions-Buttons darunter) statt
          nebeneinander - bei fixer Breite der Buttons (shrink-0) ueberlagerte
          sich das sonst auf schmalen Bildschirmen mit dem Titel. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          {gift.image_url ?? gift.link_preview_url ? (
            <img
              src={gift.image_url ?? gift.link_preview_url ?? undefined}
              alt={gift.title}
              className="h-14 w-14 shrink-0 rounded-lg border border-line object-cover"
            />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-line text-[11px] text-muted">
              Bild
            </span>
          )}
          <div className="min-w-0">
            <p className="font-semibold">{gift.title}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-line px-2.5 py-0.5 text-xs">
                {gift.occasion_name ?? "ohne Anlass"}
              </span>
            </div>
            {gift.link && (
              <div className="mt-2">
                <GiftLink href={gift.link} title={gift.link} />
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:justify-end">
          {/* Status-Umschalter: gleiche Groesse/Form wie Bearbeiten und
              Loeschen. Offen = Rahmen-Button, der beim Hover den Haken
              zeigt (Vorschau auf "besorgt"); besorgt = gruen mit Haken. */}
          <button
            type="button"
            onClick={toggleStatus}
            disabled={isPending}
            aria-label={isPurchased ? "Besorgt" : undefined}
            title={isPurchased ? "Wieder auf offen setzen" : "Als besorgt markieren"}
            className={`group btn btn-sm ${isPurchased ? "btn-success" : "btn-secondary"} ${statusAnimation.className}`}
            onAnimationEnd={statusAnimation.onAnimationEnd}
          >
            {isPurchased ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 group-hover:hidden" />
                <Undo2 className="hidden h-3.5 w-3.5 shrink-0 group-hover:block" />
              </>
            ) : (
              <>
                <Circle className="h-3.5 w-3.5 shrink-0 group-hover:hidden" />
                <CheckCircle2 className="hidden h-3.5 w-3.5 shrink-0 group-hover:block" />
              </>
            )}
            {isPurchased ? "Besorgt" : "Als besorgt markieren"}
          </button>
          <button
              type="button"
              onClick={() => {
                setIsEditing(true);
                setImageError(null);
                setImageFileName(null);
              }}
              className="btn btn-secondary btn-sm"
            >
              Bearbeiten
            </button>
            {/* Sicherheitsabfrage als eigenes Popup (Modal-Komponente)
                statt des nativen window.confirm() - sah mit Browser-/OS-
                Chrome zu fremd im App-Design aus (Feedback: "nicht über
                Google so ein Popup"). */}
            <button
              type="button"
              onClick={() => deleteDialogRef.current?.showModal()}
              className="btn btn-danger-outline btn-sm"
            >
              Löschen
            </button>
        </div>
      </div>

      <Modal dialogRef={deleteDialogRef} title="Idee löschen">
        <p className="text-sm">„{gift.title}“ wirklich löschen?</p>
        {deleteState?.error && (
          <p className="mt-2 text-xs text-danger">
            {deleteState.error}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => deleteDialogRef.current?.close()}
            className="btn btn-secondary btn-sm"
          >
            Abbrechen
          </button>
          <form
            action={deleteAction}
            onSubmit={() => {
              deleteDialogRef.current?.close();
              startRemove();
            }}
          >
            <button
              type="submit"
              disabled={isDeletePending}
              className="btn btn-danger btn-sm"
            >
              {isDeletePending ? "Wird gelöscht …" : "Löschen"}
            </button>
          </form>
        </div>
      </Modal>

      {/* Aufgaben-Platzhalter - Checkliste folgt erst in Stufe 3 (#94). */}
      <p className="mt-3 border-t border-dashed border-line pt-3 text-xs text-muted">
        Aufgaben folgen in einer späteren Ausbaustufe (#94).
      </p>
    </li>
  );
}
