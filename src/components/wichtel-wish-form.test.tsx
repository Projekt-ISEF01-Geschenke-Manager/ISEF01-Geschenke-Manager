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

    const titleInputHtml = screen.getByLabelText(/wunsch/i) as HTMLInputElement;
    fireEvent.change(titleInputHtml, { target: { value: "Kopfhörer" } });
    fireEvent.click(screen.getByRole("button", { name: /speichern/i }));

    await waitFor(() => expect(titleInputHtml.value).toBe(""));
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
});
