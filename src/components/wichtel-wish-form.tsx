"use client";

import { useActionState, useRef, useEffect } from "react";
import type { WishFormState } from "@/app/actions/wichteln-public";

// Formular fuer einen neuen Wunsch auf der persoenlichen Wichtel-Seite -
// gleiches Muster wie GiftForm/PersonForm (useActionState, Fehler mit
// anim-in, form-stagger fuer die Felder laut AGENTS.md). action kommt
// bereits fertig an den Claim-Token gebunden von der aufrufenden Seite
// herein (page.tsx) - die Komponente selbst kennt den Claim-Token nicht,
// gleiches Prinzip wie bei WichtelParticipantClaimList/onClaim.
export function WichtelWishForm({
  action,
}: {
  action: (
    prevState: WishFormState,
    formData: FormData,
  ) => Promise<WishFormState>;
}) {
  const [state, formAction, isPending] = useActionState<
    WishFormState,
    FormData
  >(action, undefined);
  const titleRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Nach erfolgreichem Speichern Formular leeren und Fokus zurueck aufs
  // Titel-Feld - mehrere Wuensche hintereinander erfassen (wie
  // GiftForm/A8). state.success ist vom Ausgangszustand (undefined)
  // unterscheidbar.
  useEffect(() => {
    if (state?.success) {
      formRef.current?.reset();
      titleRef.current?.focus();
    }
  }, [state]);

  return (
    <div>
      {state?.error && (
        <p className="anim-in mb-3 rounded-lg border border-danger-line bg-danger-bg px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}

      <form ref={formRef} action={formAction} className="form-stagger flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Wunsch *
          <input
            ref={titleRef}
            type="text"
            name="title"
            required
            placeholder="z. B. Kopfhörer"
            className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Link
          <input
            type="url"
            name="link"
            placeholder="https://…"
            className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
          />
        </label>

        <button
          type="submit"
          disabled={isPending}
          className="btn btn-primary self-start"
        >
          {isPending ? "Wird gespeichert …" : "Wunsch speichern"}
        </button>
      </form>
    </div>
  );
}
