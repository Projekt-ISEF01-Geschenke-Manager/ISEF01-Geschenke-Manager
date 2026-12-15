// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { cleanup, render, screen, fireEvent, within } from "@testing-library/react";
import { ConfirmDeleteModal } from "./confirm-delete-modal";

// jsdom kennt showModal()/close() nicht - gleiches Muster wie
// occasion-list-item.test.tsx.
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
  vi.restoreAllMocks();
});

function setup(overrides: Partial<Parameters<typeof ConfirmDeleteModal>[0]> = {}) {
  const formAction = vi.fn();
  const onConfirm = vi.fn();
  render(
    <ConfirmDeleteModal
      title="Person löschen"
      message="Oma Erna wirklich löschen?"
      formAction={formAction}
      isPending={false}
      onConfirm={onConfirm}
      {...overrides}
    />,
  );
  return { formAction, onConfirm };
}

describe("ConfirmDeleteModal", () => {
  it("öffnet beim Klick auf den Auslöser ein Popup statt window.confirm", () => {
    const confirmSpy = vi.spyOn(window, "confirm");
    setup();

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));

    const dialog = screen.getByRole("dialog", { name: "Person löschen" });
    expect(showModalMock).toHaveBeenCalled();
    expect(within(dialog).getByText("Oma Erna wirklich löschen?")).not.toBeNull();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("schließt das Popup bei Abbrechen und löst nichts aus", () => {
    const { onConfirm } = setup();

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));
    const dialog = screen.getByRole("dialog", { name: "Person löschen" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Abbrechen" }));

    expect(closeMock).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("ruft beim Bestätigen onConfirm auf und schließt das Popup", () => {
    const { onConfirm } = setup();

    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));
    const dialog = screen.getByRole("dialog", { name: "Person löschen" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Löschen" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(closeMock).toHaveBeenCalled();
  });

  it("öffnet das Popup erneut und zeigt den Fehler, wenn das Löschen fehlschlägt", () => {
    setup({ error: "Person konnte nicht gelöscht werden." });

    expect(showModalMock).toHaveBeenCalled();
    expect(screen.getByText("Person konnte nicht gelöscht werden.")).not.toBeNull();
  });

  it("zeigt denselben Fehler nach einem erneuten Versuch wieder an", () => {
    const props = {
      title: "Person löschen",
      message: "Oma Erna wirklich löschen?",
      formAction: vi.fn(),
      error: "Person konnte nicht gelöscht werden.",
    };
    const { rerender } = render(<ConfirmDeleteModal {...props} isPending={false} />);
    const dialog = screen.getByRole("dialog", { name: "Person löschen" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Löschen" }));
    expect(dialog.hasAttribute("open")).toBe(false);

    rerender(<ConfirmDeleteModal {...props} isPending />);
    expect(dialog.hasAttribute("open")).toBe(false);
    rerender(<ConfirmDeleteModal {...props} isPending={false} />);

    expect(dialog.hasAttribute("open")).toBe(true);
    expect(within(dialog).getByRole("alert").textContent).toBe(props.error);
  });

  it("zeigt am Auslöser den Wartezustand", () => {
    setup({ isPending: true, pendingLabel: "Wird gelöscht …" });

    const trigger = screen.getAllByRole("button", { name: "Wird gelöscht …" })[0];
    expect((trigger as HTMLButtonElement).disabled).toBe(true);
  });
});
