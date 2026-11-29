"use client";

import { useTransition } from "react";
import { GiftLink } from "@/components/gift-link";
import type { Wish } from "@/app/actions/wichteln-public";

// Zeigt eine Wunschliste an - entweder die eigene (editable, mit
// Loeschen-Button pro Zeile) oder die der zugeteilten Person
// (receiverWishes, nur lesend). onDelete bekommt ausschliesslich die
// wishId; welche Server-Action dahintersteckt (und wie claimToken dabei
// gebunden wird) entscheidet die aufrufende Seite (page.tsx) - die Liste
// selbst kennt den Claim-Token nicht, gleiches Muster wie bei
// WichtelParticipantClaimList/onClaim.
export function WichtelWishList({
  wishes,
  editable,
  onDelete,
}: {
  wishes: Wish[];
  editable: boolean;
  onDelete?: (id: string) => void;
}) {
  const [isPending, startTransition] = useTransition();

  if (wishes.length === 0) {
    return <p className="text-sm text-muted">Noch keine Wünsche eingetragen.</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {wishes.map((wish) => (
        <li
          key={wish.id}
          className="surface reveal flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <p className="font-medium">{wish.title}</p>
            {wish.link && (
              <div className="mt-1.5">
                <GiftLink href={wish.link} title={wish.link} />
              </div>
            )}
          </div>
          {editable && onDelete && (
            <button
              type="button"
              onClick={() => startTransition(() => onDelete(wish.id))}
              disabled={isPending}
              className="btn btn-danger-outline btn-sm shrink-0 self-start sm:self-auto"
            >
              Löschen
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
