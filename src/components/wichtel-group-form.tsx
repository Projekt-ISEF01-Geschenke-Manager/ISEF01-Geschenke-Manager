"use client";

import { useActionState } from "react";
import { createGroup, type CreateGroupState } from "@/app/actions/wichteln-admin";

// Formular fuer eine neue Wichtel-Gruppe auf /dashboard/wichteln - gleiches
// Muster wie PersonForm/ShareLinkForm (useActionState, Fehler mit anim-in,
// form-stagger fuer die Felder laut AGENTS.md). Anders als bei diesen beiden
// gibt es keinen eigenen Erfolgszustand zu rendern: createGroup() leitet bei
// Erfolg selbst per redirect() zur neuen Gruppe weiter (siehe
// wichteln-admin.ts), das Formular muss also nur den Fehlerfall abbilden.
export function WichtelGroupForm() {
  const [state, formAction, isPending] = useActionState<CreateGroupState, FormData>(
    createGroup,
    undefined,
  );

  return (
    <div>
      {state?.error && (
        <p className="anim-in mb-3 rounded-lg border border-danger-line bg-danger-bg px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}

      <form action={formAction} className="form-stagger flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Name *
          <input
            type="text"
            name="name"
            required
            placeholder="z. B. Familie Müller"
            defaultValue={state?.values?.name}
            className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Teilnehmer:innen
          <textarea
            name="participantNames"
            rows={5}
            placeholder={"Ein Name pro Zeile, z. B.\nAnna\nBen\nClara"}
            defaultValue={state?.values?.participantNames}
            className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
          />
          <span className="text-xs text-muted">
            Ein Name pro Zeile. Du kannst weitere Namen auch später ergänzen.
          </span>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Budget
          <input
            type="text"
            name="budget"
            placeholder="z. B. bis 20 €"
            defaultValue={state?.values?.budget}
            className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Termin
          <input
            type="date"
            name="eventDate"
            defaultValue={state?.values?.eventDate}
            className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
          />
        </label>

        <button
          type="submit"
          disabled={isPending}
          className="btn btn-primary self-start"
        >
          {isPending ? "Wird angelegt …" : "Gruppe anlegen"}
        </button>
      </form>
    </div>
  );
}
