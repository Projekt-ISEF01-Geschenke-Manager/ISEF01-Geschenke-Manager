// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { cleanup, render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import { OccasionListItem } from "./occasion-list-item";
import { deleteOccasion } from "@/app/actions/occasions";
import type { EditableOccasion } from "./occasion-form";

vi.mock("@/app/actions/occasions", () => ({
  deleteOccasion: vi.fn(),
}));

const deleteOccasionMock = vi.mocked(deleteOccasion);

const occasion: EditableOccasion = {
  id: "occ-1",
  name: "Muttertag",
  recurringDay: 12,
  recurringMonth: 5,
};

// jsdom implementiert <dialog> nur als normales Element, showModal()/close()
// existieren dort nicht einmal als No-op-Stubs - gleiches Muster wie
// gift-item.test.tsx/occasion-list-card.test.tsx.
let showModalMock: ReturnType<typeof vi.fn<() => void>>;
let closeMock: ReturnType<typeof vi.fn<(returnValue?: string) => void>>;

beforeEach(() => {
  deleteOccasionMock.mockReset();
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
  vi.restoreAllMocks();
});

describe("OccasionListItem", () => {
  it("zeigt Name und Tag.Monat", () => {
    render(<OccasionListItem occasion={occasion} onEdit={vi.fn()} />);

    expect(screen.getByText("Muttertag")).not.toBeNull();
    expect(screen.getByText("12. Mai")).not.toBeNull();
  });

  it("zeigt bei fehlendem Datum 'Kein Datum, bitte ergänzen' statt Tag.Monat", () => {
    render(
      <OccasionListItem
        occasion={{ ...occasion, recurringDay: null, recurringMonth: null }}
        onEdit={vi.fn()}
      />,
    );

    expect(screen.getByText("Kein Datum, bitte ergänzen")).not.toBeNull();
  });

  it("ruft onEdit mit dem Anlass auf, wenn 'Bearbeiten' geklickt wird", () => {
    const onEdit = vi.fn();
    render(<OccasionListItem occasion={occasion} onEdit={onEdit} />);

    fireEvent.click(screen.getByRole("button", { name: "Bearbeiten" }));

    expect(onEdit).toHaveBeenCalledWith(occasion);
  });

  it("öffnet beim Klick auf 'Löschen' ein Popup mit Sicherheitsabfrage, löscht noch nicht", () => {
    render(<OccasionListItem occasion={occasion} onEdit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));

    expect(showModalMock).toHaveBeenCalledTimes(1);
    expect(deleteOccasionMock).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "Anlass löschen" });
    expect(within(dialog).getByText("„Muttertag“ wirklich löschen?")).not.toBeNull();
  });

  it("löscht nicht, wenn das Popup mit Abbrechen geschlossen wird", () => {
    render(<OccasionListItem occasion={occasion} onEdit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));
    const dialog = screen.getByRole("dialog", { name: "Anlass löschen" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Abbrechen" }));

    expect(closeMock).toHaveBeenCalledTimes(1);
    expect(deleteOccasionMock).not.toHaveBeenCalled();
  });

  it("löscht erst nach Bestätigung im Popup, mit der occasionId", async () => {
    deleteOccasionMock.mockResolvedValue(undefined);
    render(<OccasionListItem occasion={occasion} onEdit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));
    const dialog = screen.getByRole("dialog", { name: "Anlass löschen" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Löschen" }));

    await waitFor(() =>
      expect(deleteOccasionMock).toHaveBeenCalledWith("occ-1", undefined, expect.anything()),
    );
  });

  it("zeigt im Popup eine Fehlermeldung, wenn die Action einen Fehler liefert", async () => {
    deleteOccasionMock.mockResolvedValue({ error: "Anlass konnte nicht gelöscht werden." });
    render(<OccasionListItem occasion={occasion} onEdit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));
    const dialog = screen.getByRole("dialog", { name: "Anlass löschen" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Löschen" }));

    expect(
      await screen.findByText("Anlass konnte nicht gelöscht werden."),
    ).not.toBeNull();
  });
});
