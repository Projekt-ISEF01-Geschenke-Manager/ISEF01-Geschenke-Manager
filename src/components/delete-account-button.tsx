"use client";

import { useActionState } from "react";
import { deleteAccount } from "@/app/actions/admin";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";

export function DeleteAccountButton({
  accountId,
  email,
}: {
  accountId: string;
  email: string;
}) {
  const [state, formAction, isPending] = useActionState(
    deleteAccount.bind(null, accountId),
    undefined,
  );

  return (
    <ConfirmDeleteModal
      title="Konto löschen"
      message={`Konto ${email} wirklich unwiderruflich löschen? Damit werden auch alle Personen, Ideen und Geschenke dieses Kontos gelöscht.`}
      formAction={formAction}
      isPending={isPending}
      error={state?.error}
    />
  );
}
