// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WichtelWishList } from "./wichtel-wish-list";
import type { Wish } from "@/app/actions/wichteln-public";

afterEach(() => {
  cleanup();
});

const wishes: Wish[] = [
  { id: "wish-1", title: "Kopfhörer", link: "https://example.com/kopfhoerer" },
  { id: "wish-2", title: "Buch", link: null },
];

describe("WichtelWishList", () => {
  it("zeigt Titel jedes Wunsches", () => {
    render(<WichtelWishList wishes={wishes} editable={false} />);

    expect(screen.getByText("Kopfhörer")).not.toBeNull();
    expect(screen.getByText("Buch")).not.toBeNull();
  });

  it("zeigt den Link, wenn einer gesetzt ist", () => {
    render(<WichtelWishList wishes={wishes} editable={false} />);

    expect(
      document.querySelector('a[href="https://example.com/kopfhoerer"]'),
    ).not.toBeNull();
  });

  it("zeigt im editable-Fall einen Löschen-Button pro Zeile (btn-danger-outline btn-sm)", () => {
    render(<WichtelWishList wishes={wishes} editable onDelete={vi.fn()} />);

    const deleteButtons = screen.getAllByRole("button", { name: /löschen/i });
    expect(deleteButtons).toHaveLength(2);
    expect(deleteButtons[0].className).toContain("btn-danger-outline");
    expect(deleteButtons[0].className).toContain("btn-sm");
  });

  it("zeigt im nicht editierbaren Fall keinen Löschen-Button", () => {
    render(<WichtelWishList wishes={wishes} editable={false} />);

    expect(screen.queryAllByRole("button", { name: /löschen/i })).toHaveLength(0);
  });

  it("ruft onDelete mit der Wunsch-ID des angeklickten Eintrags auf", () => {
    const onDelete = vi.fn();
    render(<WichtelWishList wishes={wishes} editable onDelete={onDelete} />);

    fireEvent.click(screen.getAllByRole("button", { name: /löschen/i })[0]);

    expect(onDelete).toHaveBeenCalledWith("wish-1");
  });

  it("zeigt einen Hinweis, wenn keine Wünsche vorhanden sind", () => {
    render(<WichtelWishList wishes={[]} editable={false} />);

    expect(screen.getByText(/noch keine wünsche/i)).not.toBeNull();
  });

  // AGENTS.md (Design-System): "Löschen aus Listen mit useRemoveAnimation
  // (start() beim Absenden, cancel() bei Fehler)" - gleiches Muster wie
  // gift-item.tsx. Schlägt onDelete fehl, bleibt der Eintrag bestehen
  // (nicht nur optisch wiederhergestellt) und zeigt die Fehlermeldung.
  it(
    "stellt den Eintrag wieder her und zeigt die Fehlermeldung, wenn " +
      "onDelete einen Fehler zurückgibt",
    async () => {
      const onDelete = vi.fn().mockResolvedValue({ error: "Das hat nicht geklappt." });
      render(<WichtelWishList wishes={wishes} editable onDelete={onDelete} />);

      fireEvent.click(screen.getAllByRole("button", { name: /löschen/i })[0]);

      const errorText = await waitFor(() =>
        screen.getByText("Das hat nicht geklappt."),
      );
      expect(errorText.className).toContain("anim-in");
      // Eintrag bleibt in der Liste - kein (fälschliches) Verschwinden bei
      // einem Fehler.
      expect(screen.getByText("Kopfhörer")).not.toBeNull();
    },
  );

  it("zeigt bei erfolgreichem Löschen keine Fehlermeldung an", async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(<WichtelWishList wishes={wishes} editable onDelete={onDelete} />);

    fireEvent.click(screen.getAllByRole("button", { name: /löschen/i })[0]);

    await waitFor(() => expect(onDelete).toHaveBeenCalledWith("wish-1"));
    expect(screen.queryByText("Das hat nicht geklappt.")).toBeNull();
  });

  it("zeigt im editable-Fall mit onSave zusätzlich einen Bearbeiten-Button pro Zeile", () => {
    render(
      <WichtelWishList wishes={wishes} editable onDelete={vi.fn()} onSave={vi.fn()} />,
    );

    expect(screen.getAllByRole("button", { name: /bearbeiten/i })).toHaveLength(2);
  });

  it("zeigt ohne onSave keinen Bearbeiten-Button (z. B. receiverWishes, nur lesend)", () => {
    render(<WichtelWishList wishes={wishes} editable={false} />);

    expect(screen.queryAllByRole("button", { name: /bearbeiten/i })).toHaveLength(0);
  });

  it(
    "klappt beim Klick auf Bearbeiten ein vorausgefülltes Formular auf und ersetzt die " +
      "Lösch-/Bearbeiten-Buttons durch Speichern/Abbrechen",
    () => {
      render(
        <WichtelWishList wishes={wishes} editable onDelete={vi.fn()} onSave={vi.fn()} />,
      );

      fireEvent.click(screen.getAllByRole("button", { name: /bearbeiten/i })[0]);

      const titleInput = screen.getByDisplayValue("Kopfhörer") as HTMLInputElement;
      expect(titleInput).not.toBeNull();
      expect(screen.getByDisplayValue("https://example.com/kopfhoerer")).not.toBeNull();
      expect(screen.getByRole("button", { name: /änderungen speichern/i })).not.toBeNull();
      expect(screen.getByRole("button", { name: /^abbrechen$/i })).not.toBeNull();
      // Waehrend des Bearbeitens keine Loeschen-/Bearbeiten-Buttons fuer
      // dieselbe Zeile mehr.
      expect(screen.queryAllByRole("button", { name: /^löschen$/i })).toHaveLength(1);
    },
  );

  it("sendet beim Speichern ein verstecktes wishId-Feld mit der ID des bearbeiteten Wunsches", async () => {
    const onSave = vi.fn().mockResolvedValue({ success: true });
    render(
      <WichtelWishList wishes={wishes} editable onDelete={vi.fn()} onSave={onSave} />,
    );

    fireEvent.click(screen.getAllByRole("button", { name: /bearbeiten/i })[0]);
    fireEvent.click(screen.getByRole("button", { name: /änderungen speichern/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const [, formData] = onSave.mock.calls[0] as [unknown, FormData];
    expect(formData.get("wishId")).toBe("wish-1");
    expect(formData.get("title")).toBe("Kopfhörer");
  });

  it("verlässt den Bearbeiten-Modus beim Klick auf Abbrechen, ohne onSave aufzurufen", () => {
    const onSave = vi.fn();
    render(
      <WichtelWishList wishes={wishes} editable onDelete={vi.fn()} onSave={onSave} />,
    );

    fireEvent.click(screen.getAllByRole("button", { name: /bearbeiten/i })[0]);
    fireEvent.click(screen.getByRole("button", { name: /^abbrechen$/i }));

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getAllByRole("button", { name: /bearbeiten/i })).toHaveLength(2);
  });
});
