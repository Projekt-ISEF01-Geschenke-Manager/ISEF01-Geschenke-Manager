"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

// Submit-Button fuer Formulare, die eine Server Action direkt als
// action={...} nutzen (ohne useActionState): zeigt waehrend des Absendens
// pendingLabel und ist gesperrt, damit nicht doppelt geklickt wird.
export function PendingSubmitButton({
  children,
  pendingLabel,
  className,
}: {
  children: ReactNode;
  pendingLabel: ReactNode;
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={`${className ?? ""} disabled:cursor-not-allowed disabled:opacity-60`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
