// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { PreviousGiftsCard } from "./previous-gifts-card";

const addPastGiftMock = vi.fn();
const updatePastGiftMock = vi.fn();
const deletePastGiftMock = vi.fn();
vi.mock("@/app/actions/gifts", () => ({
  addPastGift: (...args: unknown[]) => addPastGiftMock(...args),
  updatePastGift: (...args: unknown[]) => updatePastGiftMock(...args),
  deletePastGift: (...args: unknown[]) => deletePastGiftMock(...args),
}));

// jsdom implementiert <dialog> nur als normales Element, showModal()/close()
// existieren dort nicht einmal als No-op-Stubs - siehe modal.test.tsx bzw.
// gift-item.test.tsx fuer dasselbe Muster.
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
  addPastGiftMock.mockReset();
  updatePastGiftMock.mockReset();
  deletePastGiftMock.mockReset();
});

const occasions = [
  { id: "occasion-1", name: "Weihnachten" },
  { id: "occasion-2", name: "Geburtstag" },
];

describe("PreviousGiftsCard", () => {
  it("zeigt einen Hinweis, wenn es noch keine früheren Geschenke gibt", () => {
    render(
      <PreviousGiftsCard
        personId="person-1"
        personName="Oma Erna"
        occasions={occasions}
        gifts={[]}
      />,
    );

    expect(
      screen.getByText("Noch keine früheren Geschenke für Oma Erna."),
    ).not.toBeNull();
  });

  it("zeigt Titel, Anlass, Datum und optionale Beschreibung je Geschenk", () => {
    render(
      <PreviousGiftsCard
        personId="person-1"
        personName="Oma Erna"
        occasions={occasions}
        gifts={[
          {
            id: "gift-1",
            title: "Kräutergarten-Set",
            description: "Hat sich sehr gefreut.",
            occasion_id: "occasion-1",
            occasion_name: "Weihnachten",
            gift_date: "2025-12-24",
          },
          {
            id: "gift-2",
            title: "Gutschein Gärtnerei",
            description: null,
            occasion_id: null,
            occasion_name: null,
            gift_date: "2026-11-14",
          },
        ]}
      />,
    );

    expect(screen.getByText("Kräutergarten-Set")).not.toBeNull();
    expect(
      screen.getByText("Weihnachten · 24. Dezember 2025"),
    ).not.toBeNull();
    expect(screen.getByText("Hat sich sehr gefreut.")).not.toBeNull();

    expect(screen.getByText("Gutschein Gärtnerei")).not.toBeNull();
    expect(screen.getByText("ohne Anlass · 14. November 2026")).not.toBeNull();
  });

  it("öffnet beim Klick auf '+ Geschenk nachtragen' ein Popup mit Titel/Anlass/Datum/Notiz", () => {
    render(
      <PreviousGiftsCard
        personId="person-1"
        personName="Oma Erna"
        occasions={occasions}
        gifts={[]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "+ Geschenk nachtragen" }));

    expect(showModalMock).toHaveBeenCalledTimes(1);
    const dialog = screen.getByRole("dialog", { name: "Geschenk nachtragen" });
    expect(within(dialog).getByLabelText("Titel")).not.toBeNull();
    expect(
      within(dialog).getByRole("option", { name: "Geburtstag" }).parentElement,
    ).not.toBeNull();
  });

  it("legt das Geschenk mit den Popup-Daten für die übergebene Person an", async () => {
    addPastGiftMock.mockResolvedValue({ success: true });
    render(
      <PreviousGiftsCard
        personId="person-1"
        personName="Oma Erna"
        occasions={occasions}
        gifts={[]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "+ Geschenk nachtragen" }));
    const dialog = screen.getByRole("dialog", { name: "Geschenk nachtragen" });
    fireEvent.change(within(dialog).getByLabelText("Titel"), {
      target: { value: "Wärmflasche mit Strickbezug" },
    });
    fireEvent.change(within(dialog).getByLabelText("Datum"), {
      target: { value: "2024-12-24" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Hinzufügen" }));

    await waitFor(() => expect(addPastGiftMock).toHaveBeenCalled());
    const call = addPastGiftMock.mock.calls[0];
    expect(call[0]).toBe("person-1");
    const formData = call[2] as FormData;
    expect(formData.get("title")).toBe("Wärmflasche mit Strickbezug");
    expect(formData.get("giftDate")).toBe("2024-12-24");
  });

  it("schließt das Popup nach erfolgreichem Anlegen wieder", async () => {
    addPastGiftMock.mockResolvedValue({ success: true });
    render(
      <PreviousGiftsCard
        personId="person-1"
        personName="Oma Erna"
        occasions={occasions}
        gifts={[]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "+ Geschenk nachtragen" }));
    const dialog = screen.getByRole("dialog", { name: "Geschenk nachtragen" });
    fireEvent.change(within(dialog).getByLabelText("Titel"), {
      target: { value: "Gutschein" },
    });
    fireEvent.change(within(dialog).getByLabelText("Datum"), {
      target: { value: "2024-12-24" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Hinzufügen" }));

    await waitFor(() => expect(closeMock).toHaveBeenCalledTimes(1));
  });

  it("zeigt einen Fehler im Popup an, wenn das Anlegen fehlschlägt", async () => {
    addPastGiftMock.mockResolvedValue({ error: "db down" });
    render(
      <PreviousGiftsCard
        personId="person-1"
        personName="Oma Erna"
        occasions={occasions}
        gifts={[]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "+ Geschenk nachtragen" }));
    const dialog = screen.getByRole("dialog", { name: "Geschenk nachtragen" });
    fireEvent.change(within(dialog).getByLabelText("Titel"), {
      target: { value: "Gutschein" },
    });
    // Datum ist im UI "required" (Browser-Validierung) - fuer einen
    // Server-Fehler trotzdem einen gueltigen Wert setzen, sonst sendet der
    // Browser das Formular gar nicht erst ab.
    fireEvent.change(within(dialog).getByLabelText("Datum"), {
      target: { value: "2024-12-24" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Hinzufügen" }));

    await waitFor(() =>
      expect(within(dialog).getByText("db down")).not.toBeNull(),
    );
    expect(closeMock).not.toHaveBeenCalled();
  });
});

describe("PreviousGiftsCard: Eintrag bearbeiten und löschen (#340)", () => {
  const gift = {
    id: "gift-1",
    title: "Kräutergarten-Set",
    description: "Hat sich sehr gefreut.",
    occasion_id: "occasion-1",
    occasion_name: "Weihnachten",
    gift_date: "2025-12-24",
  };

  function renderCard(gifts = [gift]) {
    return render(
      <PreviousGiftsCard
        personId="person-1"
        personName="Oma Erna"
        occasions={occasions}
        gifts={gifts}
      />,
    );
  }

  // Der Eintrag selbst; das Nachtragen-Popup enthaelt Felder mit denselben
  // Beschriftungen.
  const item = () => within(screen.getByRole("listitem"));
  const field = (label: string) => item().getByLabelText<HTMLInputElement>(label);

  it("bietet an jedem Eintrag Bearbeiten und Löschen an", () => {
    renderCard([gift, { ...gift, id: "gift-2", title: "Gutschein" }]);

    for (const entry of screen.getAllByRole("listitem")) {
      expect(within(entry).getByRole("button", { name: "Bearbeiten" })).not.toBeNull();
      expect(within(entry).getByRole("button", { name: "Löschen" })).not.toBeNull();
    }
  });

  it("füllt das Formular mit den vorhandenen Werten", () => {
    renderCard();
    fireEvent.click(item().getByRole("button", { name: "Bearbeiten" }));

    expect(field("Titel").value).toBe("Kräutergarten-Set");
    expect(field("Anlass").value).toBe("occasion-1");
    expect(field("Datum").value).toBe("2025-12-24");
    expect(field("Notiz (optional)").value).toBe("Hat sich sehr gefreut.");
  });

  it("speichert die Änderungen für diesen Eintrag und klappt das Formular ein", async () => {
    updatePastGiftMock.mockResolvedValue({ success: true });
    renderCard();
    fireEvent.click(item().getByRole("button", { name: "Bearbeiten" }));
    fireEvent.change(field("Titel"), { target: { value: "Hochbeet" } });
    fireEvent.change(field("Anlass"), { target: { value: "occasion-2" } });
    fireEvent.change(field("Datum"), { target: { value: "2025-11-14" } });
    fireEvent.click(item().getByRole("button", { name: "Speichern" }));

    await waitFor(() =>
      expect(item().getByRole("button", { name: "Bearbeiten" })).not.toBeNull(),
    );
    const [giftId, , data] = updatePastGiftMock.mock.calls[0] as [string, unknown, FormData];
    expect(giftId).toBe("gift-1");
    expect(Object.fromEntries(data)).toEqual({
      title: "Hochbeet",
      occasionId: "occasion-2",
      giftDate: "2025-11-14",
      description: "Hat sich sehr gefreut.",
    });
  });

  it("zeigt einen Speicherfehler an und behält alle Eingaben", async () => {
    updatePastGiftMock.mockResolvedValue({
      error: "Das frühere Geschenk konnte nicht gespeichert werden.",
      values: {
        title: "Hochbeet",
        occasionId: "occasion-2",
        giftDate: "2025-11-14",
        description: "",
      },
    });
    renderCard();
    fireEvent.click(item().getByRole("button", { name: "Bearbeiten" }));
    fireEvent.change(field("Titel"), { target: { value: "Hochbeet" } });
    fireEvent.change(field("Anlass"), { target: { value: "occasion-2" } });
    fireEvent.click(item().getByRole("button", { name: "Speichern" }));

    expect((await item().findByRole("alert")).textContent).toBe(
      "Das frühere Geschenk konnte nicht gespeichert werden.",
    );
    expect(field("Titel").value).toBe("Hochbeet");
    expect(field("Anlass").value).toBe("occasion-2");
    expect(field("Datum").value).toBe("2025-11-14");
  });

  it("verwirft Eingaben beim Abbrechen des Bearbeitens", () => {
    renderCard();
    fireEvent.click(item().getByRole("button", { name: "Bearbeiten" }));
    fireEvent.change(field("Titel"), { target: { value: "Verworfen" } });
    fireEvent.click(item().getByRole("button", { name: "Abbrechen" }));

    expect(updatePastGiftMock).not.toHaveBeenCalled();
    expect(item().getByText("Kräutergarten-Set")).not.toBeNull();
    fireEvent.click(item().getByRole("button", { name: "Bearbeiten" }));
    expect(field("Titel").value).toBe("Kräutergarten-Set");
  });

  it("löscht erst nach Bestätigung; Abbrechen lässt den Eintrag unverändert", async () => {
    deletePastGiftMock.mockResolvedValue({ success: true });
    renderCard();
    fireEvent.click(item().getByRole("button", { name: "Löschen" }));
    const dialog = within(screen.getByRole("dialog", { name: "Geschenk löschen" }));
    expect(dialog.getByText("„Kräutergarten-Set“ wirklich löschen?")).not.toBeNull();

    fireEvent.click(dialog.getByRole("button", { name: "Abbrechen" }));
    expect(closeMock).toHaveBeenCalledTimes(1);
    expect(deletePastGiftMock).not.toHaveBeenCalled();
    expect(item().getByText("Kräutergarten-Set")).not.toBeNull();

    fireEvent.click(item().getByRole("button", { name: "Löschen" }));
    fireEvent.click(dialog.getByRole("button", { name: "Löschen" }));
    await waitFor(() => expect(deletePastGiftMock).toHaveBeenCalledTimes(1));
    expect(deletePastGiftMock.mock.calls[0][0]).toBe("gift-1");
  });

  it("öffnet die Abfrage bei einem Löschfehler erneut mit der Meldung", async () => {
    deletePastGiftMock.mockResolvedValue({
      error: "Das frühere Geschenk konnte nicht gelöscht werden.",
    });
    renderCard();
    fireEvent.click(item().getByRole("button", { name: "Löschen" }));
    const dialog = within(screen.getByRole("dialog", { name: "Geschenk löschen" }));
    fireEvent.click(dialog.getByRole("button", { name: "Löschen" }));

    expect((await dialog.findByRole("alert")).textContent).toBe(
      "Das frühere Geschenk konnte nicht gelöscht werden.",
    );
    await waitFor(() => expect(showModalMock).toHaveBeenCalledTimes(2));
  });
});
