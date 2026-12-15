"use client";

import { useActionState } from "react";
import { deletePerson } from "@/app/actions/people";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";

export function DeletePersonButton({
  personId,
  personName,
  redirectTo,
}: {
  personId: string;
  personName: string;
  // Falls gesetzt: nach erfolgreichem Loeschen dorthin wechseln (z. B. von
  // der Personenseite zurueck zur Uebersicht, da die Person dort nicht
  // mehr existiert). Die Weiterleitung passiert serverseitig in der
  // deletePerson-Action selbst (siehe dort) statt hier per router.push() -
  // sonst koennte die jetzt geloeschte Personenseite kurz neu rendern und
  // notFound() ausloesen, bevor die Weiterleitung greift (Issue #156).
  redirectTo?: string;
}) {
  const [state, formAction, isPending] = useActionState(
    deletePerson.bind(null, personId, redirectTo),
    undefined,
  );

  return (
    <ConfirmDeleteModal
      title="Person löschen"
      message={`${personName} wirklich löschen? Damit werden auch alle Ideen und Geschenke dieser Person gelöscht.`}
      formAction={formAction}
      isPending={isPending}
      error={state?.error}
    />
  );
}
