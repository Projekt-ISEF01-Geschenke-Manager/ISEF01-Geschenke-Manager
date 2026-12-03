"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  createOccasion,
  updateOccasion,
  type OccasionFormState,
} from "@/app/actions/occasions";

export type EditableOccasion = {
  id: string;
  name: string;
  recurringDay: number | null;
  recurringMonth: number | null;
};

export function OccasionForm({
  occasion,
  onSuccess,
}: {
  occasion?: EditableOccasion;
  onSuccess?: () => void;
}) {
  const action = occasion ? updateOccasion.bind(null, occasion.id) : createOccasion;
  const initialState: OccasionFormState = occasion
    ? {
        values: {
          name: occasion.name,
          day: occasion.recurringDay?.toString() ?? "",
          month: occasion.recurringMonth?.toString() ?? "",
        },
      }
    : undefined;
  const [state, formAction, isPending] = useActionState(action, initialState);

  // Gleiches Ref-Pattern wie PersonForm: onSuccessRef bleibt ueber Renders
  // hinweg stabil, der Effekt reagiert nur auf echte state-Wechsel.
  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  });

  useEffect(() => {
    if (state?.success) {
      onSuccessRef.current?.();
    }
  }, [state]);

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
            placeholder="z. B. Muttertag"
            defaultValue={state?.values?.name}
            className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
          />
        </label>

        <div className="flex flex-col gap-1 text-sm">
          <span>Datum</span>
          <div className="flex gap-2">
            <input
              type="number"
              name="day"
              aria-label="Tag"
              required
              min={1}
              max={31}
              placeholder="Tag"
              defaultValue={state?.values?.day}
              className="w-20 rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
            />
            <input
              type="number"
              name="month"
              aria-label="Monat"
              required
              min={1}
              max={12}
              placeholder="Monat"
              defaultValue={state?.values?.month}
              className="w-24 rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
            />
          </div>
        </div>

        <button type="submit" disabled={isPending} className="btn btn-primary self-start">
          {isPending ? "Wird gespeichert …" : occasion ? "Speichern" : "Anlass anlegen"}
        </button>
      </form>
    </div>
  );
}
