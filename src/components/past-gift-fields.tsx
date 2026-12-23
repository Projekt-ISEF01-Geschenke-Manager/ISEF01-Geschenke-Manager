import { ChevronDown } from "lucide-react";
import type { PastGiftFormState } from "@/app/actions/gifts";

// Felder eines frueheren Geschenks, gemeinsam genutzt vom Nachtragen-Popup
// und vom Bearbeiten-Formular.
export function PastGiftFields({
  occasions,
  values,
}: {
  occasions: { id: string; name: string }[];
  values: NonNullable<PastGiftFormState>["values"];
}) {
  return (
    <>
      <label className="flex flex-col gap-1 text-sm">
        Titel
        <input
          type="text"
          name="title"
          required
          placeholder="z. B. Kräutergarten-Set"
          defaultValue={values?.title}
          className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-2.5 py-1.5 text-base sm:text-sm"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Anlass
        <div className="relative">
          {/* React uebernimmt ein geaendertes defaultValue bei <select>
              nicht: ohne key spraenge die Auswahl nach einem Fehler auf den
              vorherigen Anlass zurueck. */}
          <select
            key={values?.occasionId}
            name="occasionId"
            defaultValue={values?.occasionId ?? ""}
            className="w-full appearance-none rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-2.5 py-1.5 pr-9 text-base sm:text-sm"
          >
            <option value="">Ohne Anlass</option>
            {occasions.map((occasion) => (
              <option key={occasion.id} value={occasion.id}>
                {occasion.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted" />
        </div>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Datum
        <input
          type="date"
          name="giftDate"
          required
          defaultValue={values?.giftDate}
          className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-2.5 py-1.5 text-base sm:text-sm"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Notiz (optional)
        <textarea
          name="description"
          rows={2}
          placeholder="z. B. hat sich sehr gefreut"
          defaultValue={values?.description}
          className="rounded-lg border border-input-border bg-input-bg focus:border-focus-ring focus:ring-3 focus:ring-focus-ring/25 focus:outline-none px-2.5 py-1.5 text-base sm:text-sm"
        />
      </label>
    </>
  );
}
