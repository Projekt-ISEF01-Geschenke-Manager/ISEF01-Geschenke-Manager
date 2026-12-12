"use client";

import { useActionState, useOptimistic, useState, useTransition } from "react";
import { X } from "lucide-react";
import {
  addGiftTask,
  toggleGiftTask,
  deleteGiftTask,
} from "@/app/actions/gift-tasks";
import {
  GIFT_TASK_SUGGESTIONS,
  MAX_GIFT_TASK_TITLE_LENGTH,
  type GiftTask,
} from "@/lib/gift-task";
import { useRemoveAnimation } from "@/lib/use-remove-animation";

function GiftTaskRow({ task }: { task: GiftTask }) {
  const [, startTransition] = useTransition();
  const [done, setDone] = useOptimistic(task.done);
  const [error, setError] = useState<string | null>(null);
  const [removeRef, startRemove, cancelRemove] = useRemoveAnimation<HTMLLIElement>();

  function toggle(next: boolean) {
    setError(null);
    startTransition(async () => {
      setDone(next);
      try {
        await toggleGiftTask(task.id, next);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Die Aufgabe konnte nicht geändert werden.");
      }
    });
  }

  function remove() {
    setError(null);
    startRemove();
    startTransition(async () => {
      const result = await deleteGiftTask(task.id);
      if (result?.error) {
        cancelRemove();
        setError(result.error);
      }
    });
  }

  return (
    <li ref={removeRef}>
      <div className="flex items-center gap-2">
        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={done}
            onChange={(event) => {
              toggle(event.target.checked);
            }}
            className="h-4 w-4 shrink-0 accent-accent"
          />
          <span className={`min-w-0 break-words ${done ? "text-muted line-through" : ""}`}>
            {task.title}
          </span>
        </label>
        <button
          type="button"
          onClick={remove}
          aria-label={`Aufgabe „${task.title}“ löschen`}
          title="Aufgabe löschen"
          className="btn btn-secondary btn-sm shrink-0"
        >
          <X aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      </div>
      {error && <p className="anim-in mt-1 text-xs text-danger">{error}</p>}
    </li>
  );
}

// Abhakbare Aufgabenliste einer Idee (#94). Ohne Aufgaben bleibt der Bereich
// eingeklappt (nur eine Zeile), damit die Ideenkarten ruhig bleiben; aufgeklappt
// erklaert er sich und bietet feste Vorschlaege zum Anklicken. Das Formular
// leert sich nach dem Absenden von selbst (React setzt Formulare mit
// action={...} zurueck).
export function GiftTaskList({
  giftId,
  tasks,
}: {
  giftId: string;
  tasks: GiftTask[];
}) {
  const [state, formAction, isPending] = useActionState(
    addGiftTask.bind(null, giftId),
    undefined,
  );
  const [open, setOpen] = useState(false);
  const expanded = open || tasks.length > 0;

  if (!expanded) {
    return (
      <div className="mt-3 flex items-center gap-2 border-t border-dashed border-line pt-3 text-sm">
        <span className="text-muted">Aufgaben</span>
        <button
          type="button"
          onClick={() => {
            setOpen(true);
          }}
          className="btn btn-secondary btn-sm"
        >
          + Aufgabe hinzufügen
        </button>
      </div>
    );
  }

  const usedTitles = new Set(tasks.map((task) => task.title.trim().toLowerCase()));
  const suggestions = GIFT_TASK_SUGGESTIONS.filter(
    (suggestion) => !usedTitles.has(suggestion.toLowerCase()),
  );

  return (
    <div className="mt-3 border-t border-dashed border-line pt-3">
      <p className="mb-2 text-xs text-muted">
        <span className="font-semibold text-text">Aufgaben</span> · Was ist bei dieser Idee noch zu tun?
      </p>
      {tasks.length > 0 && (
        <ul className="mb-3 flex flex-col gap-1.5">
          {tasks.map((task) => (
            <GiftTaskRow key={task.id} task={task} />
          ))}
        </ul>
      )}
      <form action={formAction} className="flex items-center gap-2">
        <input
          type="text"
          name="title"
          aria-label="Neue Aufgabe"
          placeholder="Neue Aufgabe …"
          maxLength={MAX_GIFT_TASK_TITLE_LENGTH}
          className="h-9 min-w-0 flex-1 rounded-lg border border-input-border bg-input-bg px-3 text-base focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none sm:text-sm"
        />
        <button type="submit" disabled={isPending} className="btn btn-secondary btn-sm shrink-0">
          {isPending ? "Wird hinzugefügt …" : "Hinzufügen"}
        </button>
      </form>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted">Vorschläge:</span>
          {suggestions.map((suggestion) => (
            <form key={suggestion} action={formAction}>
              <input type="hidden" name="title" value={suggestion} />
              <button type="submit" disabled={isPending} className="btn btn-outline btn-sm">
                + {suggestion}
              </button>
            </form>
          ))}
        </div>
      )}
      {state?.error && <p className="anim-in mt-2 text-xs text-danger">{state.error}</p>}
    </div>
  );
}
