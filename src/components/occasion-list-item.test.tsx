// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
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

beforeEach(() => {
  deleteOccasionMock.mockReset();
});

afterEach(() => {
  cleanup();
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

  it("ruft die Action nicht auf, wenn die Sicherheitsabfrage abgebrochen wird", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<OccasionListItem occasion={occasion} onEdit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));

    expect(deleteOccasionMock).not.toHaveBeenCalled();
  });

  it("nennt den Namen des Anlasses in der Sicherheitsabfrage", () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<OccasionListItem occasion={occasion} onEdit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));

    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining("Muttertag"));
  });

  it("ruft die Action mit der occasionId auf, wenn bestätigt", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    deleteOccasionMock.mockResolvedValue(undefined);
    render(<OccasionListItem occasion={occasion} onEdit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));

    await waitFor(() =>
      expect(deleteOccasionMock).toHaveBeenCalledWith("occ-1", undefined, expect.anything()),
    );
  });

  it("zeigt eine Fehlermeldung, wenn die Action einen Fehler liefert", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    deleteOccasionMock.mockResolvedValue({ error: "Anlass konnte nicht gelöscht werden." });
    render(<OccasionListItem occasion={occasion} onEdit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));

    expect(await screen.findByText("Anlass konnte nicht gelöscht werden.")).not.toBeNull();
  });
});
