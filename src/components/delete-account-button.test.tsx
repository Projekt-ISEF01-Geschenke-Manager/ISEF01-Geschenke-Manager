// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { cleanup, render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import { DeleteAccountButton } from "./delete-account-button";
import { deleteAccount } from "@/app/actions/admin";

vi.mock("@/app/actions/admin", () => ({
  deleteAccount: vi.fn(),
}));

const deleteAccountMock = vi.mocked(deleteAccount);

beforeEach(() => {
  deleteAccountMock.mockReset();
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

function openDialog() {
  fireEvent.click(screen.getByRole("button", { name: "Löschen" }));
  return screen.getByRole("dialog", { name: "Konto löschen" });
}

describe("DeleteAccountButton", () => {
  it("ruft die Action nicht auf, wenn das Popup abgebrochen wird", async () => {
    render(<DeleteAccountButton accountId="u1" email="a@b.de" />);

    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Abbrechen" }));

    expect(deleteAccountMock).not.toHaveBeenCalled();
  });

  it("ruft die Action mit der accountId auf, wenn bestaetigt", async () => {
    deleteAccountMock.mockResolvedValue(undefined);
    render(<DeleteAccountButton accountId="u1" email="a@b.de" />);

    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Löschen" }));

    await waitFor(() =>
      expect(deleteAccountMock).toHaveBeenCalledWith("u1", undefined, expect.anything()),
    );
  });

  it("nennt die E-Mail-Adresse im Popup und nutzt kein window.confirm", async () => {
    const confirmSpy = vi.spyOn(window, "confirm");
    render(<DeleteAccountButton accountId="u1" email="a@b.de" />);

    const dialog = openDialog();

    expect(within(dialog).getByText(/a@b\.de/)).not.toBeNull();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("zeigt eine Fehlermeldung, wenn die Action einen Fehler liefert", async () => {
    deleteAccountMock.mockResolvedValue({ error: "Konto konnte nicht gelöscht werden." });
    render(<DeleteAccountButton accountId="u1" email="a@b.de" />);

    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Löschen" }));

    expect(await screen.findByText("Konto konnte nicht gelöscht werden.")).not.toBeNull();
  });
});
