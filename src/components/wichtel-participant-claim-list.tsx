"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { Modal } from "@/components/modal";
import { CopyableLink } from "@/components/copyable-link";
import type { JoinGroupView, ClaimParticipantState } from "@/app/actions/wichteln-public";

type Participant = NonNullable<JoinGroupView>["participants"][number];

// Liste aller Namen einer Wichtel-Gruppe auf der Beitreten-Seite
// (Einladungslink). onClaim kommt von der aufrufenden Server-Komponente
// (page.tsx) bereits an den Einladungs-Token gebunden herein - die
// Komponente selbst kennt den Token nicht, genau wie bei anderen
// *-public-Aktionen ueblich (siehe wichteln-public.ts).
export function WichtelParticipantClaimList({
  participants,
  drawn = false,
  onClaim,
  onJoinWithNewName,
}: {
  participants: Participant[];
  // Nach dem Losen nimmt claimParticipant keine Bestaetigungen mehr an -
  // die Namen werden dann gar nicht erst anklickbar angeboten.
  drawn?: boolean;
  onClaim: (participantId: string) => Promise<ClaimParticipantState>;
  // Optional: eigenen, noch nicht in der Liste stehenden Namen eintragen
  // (joinGroupWithNewName) - wird nur angeboten, solange noch nicht
  // ausgelost wurde, genau wie das Bestaetigen eines vorgegebenen Namens.
  onJoinWithNewName?: (name: string) => Promise<ClaimParticipantState>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<Participant | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [claimToken, setClaimToken] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [ownName, setOwnName] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinedClaimToken, setJoinedClaimToken] = useState<string | null>(null);
  const [isJoinPending, startJoinTransition] = useTransition();

  function openDialog(participant: Participant) {
    // Zustand vom letzten Versuch (Fehler oder bereits erhaltener Link)
    // zuruecksetzen - ein Fehlschlag bei einem Namen darf den Dialog fuer
    // einen anderen Namen nicht blockieren oder dessen Fehlermeldung zeigen.
    setSelected(participant);
    setError(null);
    setClaimToken(null);
    dialogRef.current?.showModal();
  }

  function confirmClaim() {
    if (!selected) return;
    const participantId = selected.id;
    startTransition(async () => {
      const result = await onClaim(participantId);
      if (result?.claimToken) {
        setError(null);
        setClaimToken(result.claimToken);
      } else {
        setError(result?.error ?? "Das hat leider nicht geklappt.");
      }
    });
  }

  function submitOwnName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onJoinWithNewName) return;
    const trimmedName = ownName.trim();
    if (!trimmedName) return;
    setJoinError(null);
    startJoinTransition(async () => {
      const result = await onJoinWithNewName(trimmedName);
      if (result?.claimToken) {
        setJoinedClaimToken(result.claimToken);
      } else {
        setJoinError(result?.error ?? "Das hat leider nicht geklappt.");
      }
    });
  }

  if (drawn) {
    return (
      <div className="surface-dashed flex flex-col gap-1 rounded-xl p-5">
        <p className="font-semibold text-heading">Diese Gruppe wurde schon ausgelost.</p>
        <p className="text-sm text-muted">
          Es können keine Namen mehr bestätigt werden. Wenn du schon dabei
          bist, öffne deinen persönlichen Link, den du beim Bestätigen
          bekommen hast.
        </p>
      </div>
    );
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {participants.map((participant) => (
          <li key={participant.id}>
            {participant.claimed ? (
              <span
                aria-disabled="true"
                className="surface reveal flex items-center justify-between gap-3 rounded-2xl p-4 text-muted opacity-60"
              >
                {participant.name}
                <span className="rounded-full border border-line px-2.5 py-0.5 text-xs">
                  schon bestätigt
                </span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  openDialog(participant);
                }}
                className="surface reveal surface-interactive w-full rounded-2xl p-4 text-left font-semibold text-heading"
              >
                {participant.name}
              </button>
            )}
          </li>
        ))}
      </ul>

      <Modal dialogRef={dialogRef} title="Bist du das?">
        {selected && !claimToken && (
          <>
            <p className="text-sm">
              Bestätige, dass „{selected.name}“ dein Name in dieser Gruppe
              ist. Das lässt sich danach nicht mehr ändern.
            </p>
            {error && <p className="anim-in mt-2 text-xs text-danger">{error}</p>}
            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="btn btn-secondary btn-sm"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={confirmClaim}
                disabled={isPending}
                className="btn btn-primary btn-sm"
              >
                {isPending ? "Wird bestätigt …" : "Ja, das bin ich"}
              </button>
            </div>
          </>
        )}

        {claimToken && <WichtelJoinSuccess claimToken={claimToken} />}
      </Modal>

      {onJoinWithNewName && (
        <div className="surface-dashed flex flex-col gap-3 rounded-2xl p-5">
          {joinedClaimToken ? (
            <WichtelJoinSuccess claimToken={joinedClaimToken} />
          ) : (
            <>
              <p className="text-sm font-semibold text-heading">
                Dein Name steht noch nicht in der Liste?
              </p>
              <form onSubmit={submitOwnName} className="flex flex-wrap items-end gap-3">
                <label className="flex flex-1 flex-col gap-1 text-sm">
                  Dein Name
                  <input
                    type="text"
                    value={ownName}
                    onChange={(event) => {
                      setOwnName(event.target.value);
                    }}
                    placeholder="z. B. Jamie"
                    className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={isJoinPending || !ownName.trim()}
                  className="btn btn-primary"
                >
                  {isJoinPending ? "Wird eingetragen …" : "Beitreten"}
                </button>
              </form>
              {joinError && (
                <p className="anim-in text-xs text-danger">{joinError}</p>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}

// Bestaetigungs-Anzeige nach dem Beitreten - gleich fuer das Bestaetigen
// eines vorgegebenen Namens (Modal oben) und das Eintragen eines eigenen,
// neuen Namens (onJoinWithNewName unten).
function WichtelJoinSuccess({ claimToken }: { claimToken: string }) {
  return (
    <>
      <p className="text-sm">
        Bestätigt! Das ist dein persönlicher Link - speichere ihn gut (z. B.
        als Lesezeichen). Nur mit ihm kommst du auf einem anderen Gerät
        wieder auf deine Seite; du findest ihn dort auch jederzeit wieder.
      </p>
      <div className="mt-2">
        <CopyableLink path={`/wichteln/p/${claimToken}`} />
      </div>
      <div className="mt-4 flex justify-end">
        <Link href={`/wichteln/p/${claimToken}`} className="btn btn-primary btn-sm">
          Weiter zu meiner Seite
        </Link>
      </div>
    </>
  );
}
