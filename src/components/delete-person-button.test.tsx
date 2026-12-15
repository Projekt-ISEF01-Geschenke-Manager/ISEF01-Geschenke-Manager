// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { cleanup, render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import { DeletePersonButton } from "./delete-person-button";
import { deletePerson } from "@/app/actions/people";

vi.mock("@/app/actions/people", () => ({
  deletePerson: vi.fn(),
}));

const deletePersonMock = vi.mocked(deletePerson);

beforeEach(() => {
  deletePersonMock.mockReset();
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });
});

afterEach(() => {
  cleanup();
  // @ts-expect-error - jsdom kennt showModal()/close() nativ nicht, Stubs entfernen
  delete HTMLDialogElement.prototype.showModal;
  // @ts-expect-error - siehe oben
  delete HTMLDialogElement.prototype.close;
  vi.restoreAllMocks();
});

// Auslöser öffnet das Popup, erst dort bestätigt man das Löschen.
function confirmDelete() {
  fireEvent.click(screen.getByRole("button", { name: "Löschen" }));
  const dialog = screen.getByRole("dialog", { name: "Person löschen" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Löschen" }));
}

describe("DeletePersonButton", () => {
  // Die eigentliche Weiterleitung passiert serverseitig in der
  // deletePerson-Action (redirect()), siehe people.test.ts - hier wird nur
  // geprueft, dass die Komponente redirectTo korrekt mit personId an die
  // Action bindet (Issue #156: vorher per router.push() im Client, was zu
  // einer 404-Seite statt Weiterleitung fuehren konnte).
  it(
    "bindet redirectTo an die deletePerson-Action, wenn gesetzt " +
      "(z. B. von der Personenseite zurück zur Übersicht)",
    async () => {
      deletePersonMock.mockResolvedValue({ success: true });
      render(
        <DeletePersonButton
          personId="person-1"
          personName="Oma Erna"
          redirectTo="/dashboard"
        />,
      );

      confirmDelete();

      await waitFor(() =>
        expect(deletePersonMock).toHaveBeenCalledWith(
          "person-1",
          "/dashboard",
          undefined,
          expect.anything(),
        ),
      );
    },
  );

  it("bindet redirectTo als undefined, wenn keines übergeben wurde", async () => {
    deletePersonMock.mockResolvedValue({ success: true });
    render(<DeletePersonButton personId="person-1" personName="Oma Erna" />);

    confirmDelete();

    await waitFor(() =>
      expect(deletePersonMock).toHaveBeenCalledWith(
        "person-1",
        undefined,
        undefined,
        expect.anything(),
      ),
    );
  });

  it("bricht ab, wenn im Popup auf Abbrechen geklickt wird", async () => {
    render(
      <DeletePersonButton
        personId="person-1"
        personName="Oma Erna"
        redirectTo="/dashboard"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));
    const dialog = screen.getByRole("dialog", { name: "Person löschen" });
    expect(within(dialog).getByText(/Oma Erna wirklich löschen/)).not.toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Abbrechen" }));

    expect(deletePersonMock).not.toHaveBeenCalled();
  });

  it("nutzt kein window.confirm mehr", () => {
    const confirmSpy = vi.spyOn(window, "confirm");
    render(<DeletePersonButton personId="person-1" personName="Oma Erna" />);

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));

    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
