export const MAX_GIFT_TASK_TITLE_LENGTH = 200;

// Feste Vorschlaege zum Anklicken - bewusst keine automatisch erzeugten (#85).
export const GIFT_TASK_SUGGESTIONS = [
  "Bestellen",
  "Einpacken",
  "Karte schreiben",
  "Größe klären",
] as const;

export type GiftTask = {
  id: string;
  title: string;
  done: boolean;
};

type GiftTaskRow = GiftTask & { created_at: string };

// Aufgaben aus dem eingebetteten Select (gift_tasks(...)) fuer die Karte
// aufbereiten: aelteste zuerst, ohne created_at.
export function mapGiftTasks(rows: GiftTaskRow[] | null | undefined): GiftTask[] {
  return [...(rows ?? [])]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map(({ id, title, done }) => ({ id, title, done }));
}
