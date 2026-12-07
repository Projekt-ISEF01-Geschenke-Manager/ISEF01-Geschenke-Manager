"use client";

import { useRef, useState } from "react";
import { Modal } from "./modal";
import { OccasionForm, type EditableOccasion } from "./occasion-form";
import { OccasionListItem } from "./occasion-list-item";

export function OccasionListCard({ occasions }: { occasions: EditableOccasion[] }) {
  const addDialogRef = useRef<HTMLDialogElement>(null);
  const editDialogRef = useRef<HTMLDialogElement>(null);
  const [editingOccasion, setEditingOccasion] = useState<EditableOccasion | null>(null);

  function openEditModal(occasion: EditableOccasion) {
    setEditingOccasion(occasion);
    editDialogRef.current?.showModal();
  }

  return (
    <section
      aria-labelledby="eigene-anlaesse"
      className="flex min-w-0 flex-col gap-4 surface reveal rounded-2xl p-6"
    >
      <h2 id="eigene-anlaesse" className="text-xl font-bold text-heading">
        Eigene Anlässe
      </h2>

      {occasions.length === 0 ? (
        <button
          type="button"
          onClick={() => addDialogRef.current?.showModal()}
          className="flex min-h-[90px] items-center justify-center surface-dashed rounded-2xl p-4 text-sm font-medium text-accent"
        >
          + Anlass anlegen
        </button>
      ) : (
        <ul className="flex flex-col">
          {occasions.map((occasion) => (
            <OccasionListItem key={occasion.id} occasion={occasion} onEdit={openEditModal} />
          ))}
        </ul>
      )}

      <Modal dialogRef={addDialogRef} title="Anlass anlegen">
        <OccasionForm onSuccess={() => addDialogRef.current?.close()} />
      </Modal>

      <Modal dialogRef={editDialogRef} title="Anlass bearbeiten">
        {editingOccasion && (
          <OccasionForm
            key={editingOccasion.id}
            occasion={editingOccasion}
            onSuccess={() => editDialogRef.current?.close()}
          />
        )}
      </Modal>
    </section>
  );
}
