"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { Circle, CheckCircle2 } from "lucide-react";
import { Modal } from "@/components/modal";
import { useRemoveAnimation } from "@/lib/use-remove-animation";
import type { GroupProgress } from "@/app/actions/wichteln-admin";

type ActionResult = { error?: string } | undefined;
type Participant = GroupProgress["participants"][number];

const MIN_PARTICIPANTS_FOR_DRAW = 3;

// Design-Doc (docs/superpowers/specs/2026-11-29-wichteln-design.md,
// Abschnitt "Admin-Dashboard"): exakter Warnhinweis beim Entfernen eines
// bereits bestaetigten Namens - verbindlich fuer diese UI, nicht nur eine
// Formulierungsempfehlung.
const REMOVE_CLAIMED_WARNING =
  "Die Person verliert damit ihren Zugang zu dieser Wichtel-Runde.";
const DELETE_DRAWN_WARNING =
  "Diese Gruppe wurde schon ausgelost - Löschen entfernt auch alle Zuordnungen und Wunschlisten unwiderruflich.";

export type WichtelAdminPanelProps = {
  group: GroupProgress;
  onAddParticipant: (name: string) => Promise<ActionResult>;
  onRemoveParticipant: (participantId: string) => Promise<ActionResult>;
  onAddExclusion: (
    participantAId: string,
    participantBId: string,
  ) => Promise<ActionResult>;
  onRemoveExclusion: (exclusionId: string) => Promise<ActionResult>;
  onDraw: () => Promise<{ error?: string; success?: boolean } | undefined>;
  onResetAccess: (participantId: string) => Promise<ActionResult>;
  onDeleteGroup: () => Promise<void>;
};

// Admin-Detailseite einer Wichtel-Gruppe (Task 11). Bekommt ausschliesslich
// GroupProgress - dieser Typ hat (siehe wichteln-admin.ts) an keiner Stelle
// ein giver/receiver-Feld, kann also schon strukturell keine Zuordnung
// zeigen. Die zentrale Sicherheits-Zusage des Features ("niemand - auch
// nicht die Organisator:in - sieht, wer wen beschenkt") gilt hier allein
// schon deshalb, weil diese Komponente die dafuer noetigen Daten nie in der
// Hand hat.
export function WichtelAdminPanel({
  group,
  onAddParticipant,
  onRemoveParticipant,
  onAddExclusion,
  onRemoveExclusion,
  onDraw,
  onResetAccess,
  onDeleteGroup,
}: WichtelAdminPanelProps) {
  const isDrawn = group.drawnAt !== null;
  const confirmedCount = group.participants.filter((participant) => participant.claimed)
    .length;

  const participantsById = new Map(
    group.participants.map((participant) => [participant.id, participant]),
  );
  function participantName(id: string): string {
    return participantsById.get(id)?.name ?? "Unbekannt";
  }

  const [newParticipantName, setNewParticipantName] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [isAddPending, startAdd] = useTransition();

  function handleAddParticipant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newParticipantName.trim();
    if (!name) return;
    setAddError(null);
    startAdd(async () => {
      const result = await onAddParticipant(name);
      if (result?.error) {
        setAddError(result.error);
      } else {
        setNewParticipantName("");
      }
    });
  }

  const [exclusionAId, setExclusionAId] = useState("");
  const [exclusionBId, setExclusionBId] = useState("");
  const [exclusionError, setExclusionError] = useState<string | null>(null);
  const [isExclusionPending, startExclusion] = useTransition();

  function handleAddExclusion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!exclusionAId || !exclusionBId) return;
    setExclusionError(null);
    startExclusion(async () => {
      const result = await onAddExclusion(exclusionAId, exclusionBId);
      if (result?.error) {
        setExclusionError(result.error);
      } else {
        setExclusionAId("");
        setExclusionBId("");
      }
    });
  }

  const [drawError, setDrawError] = useState<string | null>(null);
  const [isDrawPending, startDraw] = useTransition();

  function handleDraw() {
    setDrawError(null);
    startDraw(async () => {
      const result = await onDraw();
      if (result?.error) {
        setDrawError(result.error);
      }
    });
  }

  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeletePending, startDelete] = useTransition();

  function handleDeleteGroup() {
    setDeleteError(null);
    startDelete(async () => {
      // deleteGroup() redirectet bei Erfolg selbst (siehe
      // wichteln-admin.ts) - diese Zeile wird dann gar nicht erreicht.
      // Ein etwaiger Fehler liefert hier nichts zum Anzeigen (deleteGroup
      // gibt void zurueck), der Dialog bleibt also schlicht offen stehen.
      await onDeleteGroup();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby="teilnehmer-heading"
        className="surface reveal flex flex-col gap-4 rounded-2xl p-6"
      >
        <h2 id="teilnehmer-heading" className="text-xl font-bold text-heading">
          Teilnehmer:innen ({group.participants.length})
        </h2>

        {group.participants.length === 0 ? (
          <p className="text-sm text-muted">Noch keine Teilnehmer:innen eingetragen.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {group.participants.map((participant) => (
              <ParticipantRow
                key={participant.id}
                participant={participant}
                isDrawn={isDrawn}
                onRemove={onRemoveParticipant}
                onResetAccess={onResetAccess}
              />
            ))}
          </ul>
        )}

        {!isDrawn && (
          <form
            onSubmit={handleAddParticipant}
            className="form-stagger flex flex-wrap items-end gap-3"
          >
            <label className="flex flex-1 flex-col gap-1 text-sm">
              Name der neuen Person
              <input
                type="text"
                value={newParticipantName}
                onChange={(event) => {
                  setNewParticipantName(event.target.value);
                }}
                placeholder="z. B. David"
                className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={isAddPending || !newParticipantName.trim()}
              className="btn btn-secondary"
            >
              {isAddPending ? "Wird hinzugefügt …" : "Hinzufügen"}
            </button>
          </form>
        )}
        {addError && <p className="anim-in text-xs text-danger">{addError}</p>}
      </section>

      <section
        aria-labelledby="ausschluesse-heading"
        className="surface reveal flex flex-col gap-4 rounded-2xl p-6"
      >
        <h2 id="ausschluesse-heading" className="text-xl font-bold text-heading">
          Ausschlüsse
        </h2>
        <p className="text-sm text-muted">
          Zwei Personen, die sich nicht gegenseitig ziehen sollen (z. B. Partner:innen) -
          nur editierbar vor dem Losen, danach festgeschrieben.
        </p>

        {group.exclusions.length === 0 ? (
          <p className="text-sm text-muted">Noch keine Ausschlüsse eingetragen.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {group.exclusions.map((exclusion) => (
              <ExclusionRow
                key={exclusion.id}
                label={`${participantName(exclusion.participantAId)} ↔ ${participantName(exclusion.participantBId)}`}
                isDrawn={isDrawn}
                onRemove={() => onRemoveExclusion(exclusion.id)}
              />
            ))}
          </ul>
        )}

        {!isDrawn && group.participants.length >= 2 && (
          <form
            onSubmit={handleAddExclusion}
            className="form-stagger flex flex-wrap items-end gap-3"
          >
            <label className="flex flex-col gap-1 text-sm">
              Person A
              <select
                value={exclusionAId}
                onChange={(event) => {
                  setExclusionAId(event.target.value);
                }}
                className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
              >
                <option value="">Bitte wählen</option>
                {group.participants.map((participant) => (
                  <option key={participant.id} value={participant.id}>
                    {participant.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Person B
              <select
                value={exclusionBId}
                onChange={(event) => {
                  setExclusionBId(event.target.value);
                }}
                className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-3 py-2 text-base sm:text-sm"
              >
                <option value="">Bitte wählen</option>
                {group.participants.map((participant) => (
                  <option key={participant.id} value={participant.id}>
                    {participant.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={isExclusionPending || !exclusionAId || !exclusionBId}
              className="btn btn-secondary"
            >
              Ausschluss hinzufügen
            </button>
          </form>
        )}
        {exclusionError && <p className="anim-in text-xs text-danger">{exclusionError}</p>}
      </section>

      <section
        aria-labelledby="auslosen-heading"
        className="surface reveal flex flex-col gap-4 rounded-2xl p-6"
      >
        <h2 id="auslosen-heading" className="text-xl font-bold text-heading">
          Auslosen
        </h2>
        <p className="text-sm text-muted">
          {confirmedCount} von {group.participants.length} Teilnehmer:innen haben bisher
          bestätigt - mindestens 3 Bestätigungen werden zum Auslosen benötigt.
        </p>

        {isDrawn ? (
          <p className="flex items-center gap-1.5 text-sm font-semibold text-success">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Diese Gruppe wurde bereits ausgelost.
          </p>
        ) : (
          <button
            type="button"
            onClick={handleDraw}
            disabled={isDrawPending || confirmedCount < MIN_PARTICIPANTS_FOR_DRAW}
            className="btn btn-primary self-start"
          >
            {isDrawPending ? "Wird ausgelost …" : "Jetzt auslosen"}
          </button>
        )}
        {drawError && <p className="anim-in text-xs text-danger">{drawError}</p>}
      </section>

      <section
        aria-labelledby="loeschen-heading"
        className="surface reveal flex flex-col gap-4 rounded-2xl p-6"
      >
        <h2 id="loeschen-heading" className="text-xl font-bold text-heading">
          Gruppe löschen
        </h2>
        <button
          type="button"
          onClick={() => deleteDialogRef.current?.showModal()}
          className="btn btn-danger-outline self-start"
        >
          Gruppe löschen
        </button>
      </section>

      <Modal dialogRef={deleteDialogRef} title="Gruppe löschen">
        <p className="text-sm">„{group.name}“ wirklich löschen?</p>
        {isDrawn && (
          <p className="anim-in mt-2 text-xs text-danger">{DELETE_DRAWN_WARNING}</p>
        )}
        {deleteError && <p className="anim-in mt-2 text-xs text-danger">{deleteError}</p>}
        <div className="mt-4 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => deleteDialogRef.current?.close()}
            className="btn btn-secondary btn-sm"
          >
            Abbrechen
          </button>
          <button
            type="button"
            onClick={handleDeleteGroup}
            disabled={isDeletePending}
            className="btn btn-danger btn-sm"
          >
            {isDeletePending ? "Wird gelöscht …" : "Löschen"}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function ExclusionRow({
  label,
  isDrawn,
  onRemove,
}: {
  label: string;
  isDrawn: boolean;
  onRemove: () => Promise<ActionResult>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransitionRemove] = useTransition();
  const [removeRef, startRemoveAnim, cancelRemoveAnim] = useRemoveAnimation<HTMLLIElement>();

  function handleRemove() {
    setError(null);
    // Optimistisch: die Zeile schrumpft sofort beim Absenden (start()) -
    // wird das Entfernen anschliessend von der Server-Action zurueckgewiesen
    // (result.error), kommt sie per cancel() wieder zurueck, statt einfach
    // in einem kaputten Zwischenzustand zu haengen (AGENTS.md:
    // useRemoveAnimation, gleiches Muster wie wichtel-wish-list.tsx).
    startRemoveAnim();
    startTransitionRemove(async () => {
      const result = await onRemove();
      if (result?.error) {
        cancelRemoveAnim();
        setError(result.error);
      }
    });
  }

  return (
    <li
      ref={removeRef}
      className="flex flex-col gap-1 rounded-lg border border-line px-3 py-2 text-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <span>{label}</span>
        {!isDrawn && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={isPending}
            className="btn btn-danger-outline btn-sm"
          >
            {isPending ? "Wird entfernt …" : "Entfernen"}
          </button>
        )}
      </div>
      {error && <p className="anim-in text-xs text-danger">{error}</p>}
    </li>
  );
}

function ParticipantRow({
  participant,
  isDrawn,
  onRemove,
  onResetAccess,
}: {
  participant: Participant;
  isDrawn: boolean;
  onRemove: (participantId: string) => Promise<ActionResult>;
  onResetAccess: (participantId: string) => Promise<ActionResult>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [isRemovePending, startRemove] = useTransition();
  const [removeRef, startRemoveAnim, cancelRemoveAnim] = useRemoveAnimation<HTMLLIElement>();

  const resetDialogRef = useRef<HTMLDialogElement>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);
  const [isResetPending, startReset] = useTransition();

  function handleRemove() {
    setRemoveError(null);
    // Optimistisch wie bei gift-item.tsx: Popup schliesst sofort, die Zeile
    // schrumpft beim Absenden (start()) - wird das Entfernen anschliessend
    // von der Server-Action zurueckgewiesen (result.error), kommt die Zeile
    // per cancel() wieder zurueck UND das Popup oeffnet sich erneut mit der
    // Fehlermeldung, statt die Zeile in einem kaputten Zwischenzustand
    // haengen zu lassen (AGENTS.md: useRemoveAnimation, gleiches Muster wie
    // gift-item.tsx/wichtel-wish-list.tsx).
    dialogRef.current?.close();
    startRemoveAnim();
    startRemove(async () => {
      const result = await onRemove(participant.id);
      if (result?.error) {
        cancelRemoveAnim();
        setRemoveError(result.error);
        dialogRef.current?.showModal();
      }
    });
  }

  function handleResetAccess() {
    setResetError(null);
    setResetDone(false);
    resetDialogRef.current?.close();
    startReset(async () => {
      // Rueckgabewert enthaelt (siehe resetParticipantAccess in
      // wichteln-admin.ts) nie den alten/neuen claim_token - entsprechend
      // zeigt diese Zeile auch bei Erfolg nur eine Bestaetigung, nie einen
      // Token.
      const result = await onResetAccess(participant.id);
      if (result?.error) {
        setResetError(result.error);
      } else {
        setResetDone(true);
      }
    });
  }

  return (
    <li
      ref={removeRef}
      className="surface reveal flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <p className="font-semibold text-heading">{participant.name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
          <span
            className={`flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${
              participant.claimed
                ? "border-success-line bg-success-bg text-success"
                : "border-line"
            }`}
          >
            {participant.claimed ? (
              <CheckCircle2 className="h-3 w-3 shrink-0" />
            ) : (
              <Circle className="h-3 w-3 shrink-0" />
            )}
            {participant.claimed ? "bestätigt" : "offen"}
          </span>
          <span>
            {participant.wishCount}{" "}
            {participant.wishCount === 1 ? "Wunsch" : "Wünsche"}
          </span>
        </div>
        {resetError && <p className="anim-in mt-1 text-xs text-danger">{resetError}</p>}
        {resetDone && !resetError && (
          <p className="anim-in mt-1 text-xs text-success">
            Zugang zurückgesetzt - kann sich über den Gruppen-Link erneut bestätigen.
          </p>
        )}
        {removeError && <p className="anim-in mt-1 text-xs text-danger">{removeError}</p>}
      </div>

      <div className="flex shrink-0 flex-wrap gap-1.5">
        {/* Nur vor dem Losen und nur fuer bestaetigte Namen: Nach dem Losen
            koennte die Organisator:in den wieder offenen Namen sonst ueber
            den Gruppen-Link selbst bestaetigen und die fremde Zuordnung
            lesen (Server-Action lehnt das ebenfalls ab); bei einem nie
            bestaetigten Namen gibt es nichts zurueckzusetzen. */}
        {!isDrawn && participant.claimed && (
          <button
            type="button"
            onClick={() => resetDialogRef.current?.showModal()}
            disabled={isResetPending}
            className="btn btn-secondary btn-sm"
          >
            {isResetPending ? "Wird zurückgesetzt …" : "Zugang zurücksetzen"}
          </button>
        )}
        {!isDrawn && (
          <button
            type="button"
            onClick={() => dialogRef.current?.showModal()}
            className="btn btn-danger-outline btn-sm"
          >
            Entfernen
          </button>
        )}
      </div>

      <Modal dialogRef={resetDialogRef} title="Zugang zurücksetzen">
        <p className="text-sm">
          Zugang von „{participant.name}“ wirklich zurücksetzen?
        </p>
        <p className="mt-2 text-xs text-muted">
          Der bisherige persönliche Link funktioniert danach nicht mehr. Der
          Name kann über den Gruppen-Link neu bestätigt werden, die Wünsche
          bleiben erhalten. Nach dem Losen ist das nicht mehr möglich.
        </p>
        <div className="mt-4 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => resetDialogRef.current?.close()}
            className="btn btn-secondary btn-sm"
          >
            Abbrechen
          </button>
          <button
            type="button"
            onClick={handleResetAccess}
            disabled={isResetPending}
            className="btn btn-primary btn-sm"
          >
            {isResetPending ? "Wird zurückgesetzt …" : "Zurücksetzen"}
          </button>
        </div>
      </Modal>

      <Modal dialogRef={dialogRef} title="Teilnehmer:in entfernen">
        <p className="text-sm">
          „{participant.name}“ wirklich aus dieser Gruppe entfernen?
        </p>
        {participant.claimed && (
          <p className="anim-in mt-2 text-xs text-danger">{REMOVE_CLAIMED_WARNING}</p>
        )}
        {removeError && <p className="anim-in mt-2 text-xs text-danger">{removeError}</p>}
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
            onClick={handleRemove}
            disabled={isRemovePending}
            className="btn btn-danger btn-sm"
          >
            {isRemovePending ? "Wird entfernt …" : "Entfernen"}
          </button>
        </div>
      </Modal>
    </li>
  );
}
