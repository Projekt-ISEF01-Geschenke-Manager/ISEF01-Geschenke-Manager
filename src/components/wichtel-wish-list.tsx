"use client";

import { useState, useTransition } from "react";
import { useRemoveAnimation } from "@/lib/use-remove-animation";
import { GiftLink } from "@/components/gift-link";
import type { Wish } from "@/app/actions/wichteln-public";

type DeleteResult = { error?: string } | undefined;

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
  onDelete?: (id: string) => DeleteResult | Promise<DeleteResult>;
}) {
  if (wishes.length === 0) {
    return <p className="text-sm text-muted">Noch keine Wünsche eingetragen.</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {wishes.map((wish) => (
        <WichtelWishRow
          key={wish.id}
          wish={wish}
          editable={editable}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
}

function WichtelWishRow({
  wish,
  editable,
  onDelete,
}: {
  wish: Wish;
  editable: boolean;
  onDelete?: (id: string) => DeleteResult | Promise<DeleteResult>;
}) {
  const [removeRef, startRemove, cancelRemove] = useRemoveAnimation<HTMLLIElement>();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleDelete() {
    if (!onDelete) return;
    setError(null);
    // Optimistisch: die Zeile schrumpft sofort beim Absenden (start()) -
    // wird das Loeschen anschliessend durch die Server-Action
    // zurueckgewiesen (result.error), kommt sie per cancel() wieder
    // zurueck, statt einfach stehen zu bleiben oder falsch zu verschwinden
    // (AGENTS.md: useRemoveAnimation, gleiches Muster wie gift-item.tsx).
    startRemove();
    startTransition(async () => {
      const result = await onDelete(wish.id);
      if (result?.error) {
        cancelRemove();
        setError(result.error);
      }
    });
  }

  return (
    <li
      ref={removeRef}
      className="surface reveal flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <p className="font-medium">{wish.title}</p>
        {wish.link && (
          <div className="mt-1.5">
            <GiftLink href={wish.link} title={wish.link} />
          </div>
        )}
        {error && <p className="anim-in mt-1.5 text-xs text-danger">{error}</p>}
      </div>
      {editable && onDelete && (
        <button
          type="button"
          onClick={handleDelete}
          disabled={isPending}
          className="btn btn-danger-outline btn-sm shrink-0 self-start sm:self-auto"
        >
          Löschen
        </button>
      )}
    </li>
  );
}
