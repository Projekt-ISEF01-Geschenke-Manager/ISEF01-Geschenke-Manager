// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WichtelWishForm } from "./wichtel-wish-form";

afterEach(() => {
  cleanup();
});

describe("WichtelWishForm", () => {
  it("rendert Titel- und Link-Feld sowie den Speichern-Button", () => {
    render(<WichtelWishForm action={vi.fn()} />);

    expect(screen.getByLabelText(/wunsch/i)).not.toBeNull();
    expect(screen.getByRole("button", { name: /speichern/i })).not.toBeNull();
  });

  it("zeigt eine Fehlermeldung aus dem Action-State mit anim-in an", async () => {
    const action = vi.fn().mockResolvedValue({
      error: "Titel darf höchstens 120 Zeichen lang sein.",
    });
    render(<WichtelWishForm action={action} />);

    // Titel-Feld ist "required" (Browser-Validierung) - fuer den Fehler-Fall
    // trotzdem erst befuellen, sonst wird gar nicht erst abgeschickt.
    fireEvent.change(screen.getByLabelText(/wunsch/i), {
      target: { value: "Kopfhörer" },
    });
    fireEvent.click(screen.getByRole("button", { name: /speichern/i }));

    const errorText = await waitFor(() =>
      screen.getByText("Titel darf höchstens 120 Zeichen lang sein."),
    );
    expect(errorText.className).toContain("anim-in");
  });

  it("leert das Formular nach erfolgreichem Speichern", async () => {
    const action = vi.fn().mockResolvedValue({ success: true });
    render(<WichtelWishForm action={action} />);

    const titleInput = screen.getByLabelText(/wunsch/i) as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: "Kopfhörer" } });
    fireEvent.click(screen.getByRole("button", { name: /speichern/i }));

    await waitFor(() => expect(titleInput.value).toBe(""));
  });

  it("ruft die übergebene action beim Absenden auf", async () => {
    const action = vi.fn().mockResolvedValue({ success: true });
    render(<WichtelWishForm action={action} />);

    fireEvent.change(screen.getByLabelText(/wunsch/i), {
      target: { value: "Kopfhörer" },
    });
    fireEvent.click(screen.getByRole("button", { name: /speichern/i }));

    await waitFor(() => expect(action).toHaveBeenCalled());
  });

  it(
    "zeigt im Bearbeiten-Modus (wishId gesetzt) die initialValues vorausgefüllt, " +
      "einen Abbrechen-Button und 'Änderungen speichern' statt 'Wunsch speichern'",
    () => {
      render(
        <WichtelWishForm
          action={vi.fn()}
          wishId="wish-1"
          initialValues={{ title: "Kopfhörer", link: "https://example.com" }}
          onCancel={vi.fn()}
        />,
      );

      expect(screen.getByDisplayValue("Kopfhörer")).not.toBeNull();
      expect(screen.getByDisplayValue("https://example.com")).not.toBeNull();
      expect(screen.getByRole("button", { name: /änderungen speichern/i })).not.toBeNull();
      expect(screen.getByRole("button", { name: /^abbrechen$/i })).not.toBeNull();
    },
  );

  it("schickt im Bearbeiten-Modus die wishId als verstecktes Feld mit", async () => {
    const action = vi.fn().mockResolvedValue({ success: true });
    render(
      <WichtelWishForm
        action={action}
        wishId="wish-1"
        initialValues={{ title: "Kopfhörer", link: null }}
        onCancel={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /änderungen speichern/i }));

    await waitFor(() => expect(action).toHaveBeenCalled());
    const [, formData] = action.mock.calls[0] as [unknown, FormData];
    expect(formData.get("wishId")).toBe("wish-1");
  });

  it("ruft onCancel beim Klick auf Abbrechen auf, ohne die action aufzurufen", () => {
    const action = vi.fn();
    const onCancel = vi.fn();
    render(
      <WichtelWishForm
        action={action}
        wishId="wish-1"
        initialValues={{ title: "Kopfhörer", link: null }}
        onCancel={onCancel}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^abbrechen$/i }));

    expect(onCancel).toHaveBeenCalled();
    expect(action).not.toHaveBeenCalled();
  });

  it("ruft onCancel statt das Formular zu leeren auf, wenn im Bearbeiten-Modus erfolgreich gespeichert wurde", async () => {
    const action = vi.fn().mockResolvedValue({ success: true });
    const onCancel = vi.fn();
    render(
      <WichtelWishForm
        action={action}
        wishId="wish-1"
        initialValues={{ title: "Kopfhörer", link: null }}
        onCancel={onCancel}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /änderungen speichern/i }));

    await waitFor(() => expect(onCancel).toHaveBeenCalled());
  });
});
