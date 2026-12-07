// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent, within } from "@testing-library/react";
import { OccasionListCard } from "./occasion-list-card";
import type { EditableOccasion } from "./occasion-form";

// OccasionListItem (Loeschen) hat einen eigenen Test
// (occasion-list-item.test.tsx) - hier reicht ein Stub, damit der reale
// deleteOccasion()-Aufruf (inkl. Supabase-Client) nicht geladen wird.
vi.mock("@/app/actions/occasions", () => ({
  deleteOccasion: vi.fn(),
}));

// OccasionForm hat einen eigenen Test (occasion-form.test.tsx) - hier
// interessiert nur, ob die richtige Variante (anlegen/bearbeiten) in das
// richtige Modal gerendert wird und ob onSuccess das jeweilige Modal
// schließt, nicht das Formular selbst. Gleiches Muster wie
// dashboard-overview.test.tsx für PersonForm/GiftForm.
vi.mock("./occasion-form", () => ({
  OccasionForm: ({
    occasion,
    onSuccess,
  }: {
    occasion?: EditableOccasion;
    onSuccess?: () => void;
  }) => (
    <div>
      OccasionForm-Platzhalter für {occasion ? occasion.name : "neuen Anlass"}
      {/* Unkontrolliertes Feld mit defaultValue wie im echten OccasionForm -
          nur eine Text-Interpolation wuerde den Remount-Bug beim Wechsel
          zwischen zwei Anlaessen (siehe Test unten) nicht abbilden, weil
          Text-Kinder bei jedem Render aktualisiert werden, defaultValue
          aber nur beim ersten Mount greift. */}
      <input aria-label="Name (Platzhalter)" defaultValue={occasion?.name ?? ""} readOnly />
      <button type="button" onClick={onSuccess}>
        Erfolg simulieren
      </button>
    </div>
  ),
}));

// jsdom implementiert <dialog> nur als normales Element, showModal()/close()
// existieren dort nicht einmal als No-op-Stubs - gleiches Muster wie
// dashboard-overview.test.tsx.
let showModalMock: ReturnType<typeof vi.fn<() => void>>;
let closeMock: ReturnType<typeof vi.fn<(returnValue?: string) => void>>;

beforeEach(() => {
  showModalMock = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  closeMock = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });
  HTMLDialogElement.prototype.showModal = showModalMock;
  HTMLDialogElement.prototype.close = closeMock;
});

afterEach(() => {
  cleanup();
  // @ts-expect-error - jsdom kennt showModal()/close() nativ nicht, Stubs entfernen
  delete HTMLDialogElement.prototype.showModal;
  // @ts-expect-error - siehe oben
  delete HTMLDialogElement.prototype.close;
});

describe("OccasionListCard", () => {
  it("zeigt bei leerer Liste den Platzhalter '+ Anlass anlegen', der ein Anlege-Modal öffnet", () => {
    render(<OccasionListCard occasions={[]} />);

    fireEvent.click(screen.getByRole("button", { name: "+ Anlass anlegen" }));

    expect(showModalMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText("OccasionForm-Platzhalter für neuen Anlass")).not.toBeNull();
  });

  it("zeigt pro Anlass Name und Tag.Monat", () => {
    const occasions: EditableOccasion[] = [
      { id: "occ-1", name: "Muttertag", recurringDay: 12, recurringMonth: 5 },
    ];
    render(<OccasionListCard occasions={occasions} />);

    expect(screen.getByText("Muttertag")).not.toBeNull();
    expect(screen.getByText("12. Mai")).not.toBeNull();
  });

  it("zeigt bei fehlendem Datum 'Kein Datum, bitte ergänzen' statt Tag.Monat", () => {
    const occasions: EditableOccasion[] = [
      { id: "occ-2", name: "Jubiläum", recurringDay: null, recurringMonth: null },
    ];
    render(<OccasionListCard occasions={occasions} />);

    expect(screen.getByText("Kein Datum, bitte ergänzen")).not.toBeNull();
  });

  it("öffnet beim Klick auf 'Bearbeiten' ein Modal mit dem passenden Anlass und schließt es nach onSuccess", () => {
    const occasions: EditableOccasion[] = [
      { id: "occ-1", name: "Muttertag", recurringDay: 12, recurringMonth: 5 },
    ];
    render(<OccasionListCard occasions={occasions} />);

    fireEvent.click(screen.getByRole("button", { name: "Bearbeiten" }));

    expect(showModalMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText("OccasionForm-Platzhalter für Muttertag")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Erfolg simulieren" }));

    expect(closeMock).toHaveBeenCalledTimes(1);
  });

  it("baut das Bearbeiten-Formular beim Wechsel zwischen zwei Anlässen neu auf, statt die Felder des vorherigen Anlasses stehen zu lassen", () => {
    const occasions: EditableOccasion[] = [
      { id: "occ-1", name: "Muttertag", recurringDay: 12, recurringMonth: 5 },
      { id: "occ-2", name: "Jahrestag", recurringDay: 1, recurringMonth: 9 },
    ];
    render(<OccasionListCard occasions={occasions} />);

    const [editMuttertag, editJahrestag] = screen.getAllByRole("button", {
      name: "Bearbeiten",
    });
    // Das Anlege-Modal (ohne occasion-Prop) ist immer mitgerendert und hat
    // sein eigenes "Name (Platzhalter)"-Feld - deshalb gezielt im
    // Bearbeiten-Dialog suchen, nicht ueber den ganzen Screen.
    const editDialog = () => screen.getByRole("dialog", { name: "Anlass bearbeiten", hidden: true });

    fireEvent.click(editMuttertag);
    expect(within(editDialog()).getByLabelText("Name (Platzhalter)")).toHaveProperty(
      "value",
      "Muttertag",
    );

    fireEvent.click(editJahrestag);
    expect(within(editDialog()).getByLabelText("Name (Platzhalter)")).toHaveProperty(
      "value",
      "Jahrestag",
    );
  });
});
