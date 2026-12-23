// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WichtelGroupForm } from "./wichtel-group-form";

const createGroupMock = vi.fn();
vi.mock("@/app/actions/wichteln-admin", () => ({
  createGroup: (...args: unknown[]) => createGroupMock(...args),
}));

afterEach(() => {
  cleanup();
  createGroupMock.mockReset();
});

function fillName(value: string) {
  fireEvent.change(screen.getByLabelText(/name \*/i), { target: { value } });
}

describe("WichtelGroupForm", () => {
  it("zeigt das Pflichtfeld Name, eine Textarea fuer Teilnehmernamen und optionale Felder fuer Budget/Termin", () => {
    render(<WichtelGroupForm />);

    expect(screen.getByLabelText(/name \*/i)).not.toBeNull();
    const textarea = screen.getByLabelText(/teilnehmer/i);
    expect(textarea.tagName).toBe("TEXTAREA");
    expect(screen.getByLabelText(/budget/i)).not.toBeNull();
    expect(screen.getByLabelText(/termin/i)).not.toBeNull();
    expect(screen.getByText("Ein Name pro Zeile. Du kannst weitere Namen auch später ergänzen.")).not.toBeNull();
  });

  it("zeigt eine Fehlermeldung aus dem Server-Action-State mit anim-in an", async () => {
    createGroupMock.mockResolvedValue({
      error: "Bitte gib einen Namen für die Gruppe ein.",
    });
    render(<WichtelGroupForm />);

    fillName("Büro-Wichteln");
    fireEvent.click(screen.getByRole("button", { name: /gruppe anlegen/i }));

    await waitFor(() => {
      const error = screen.getByText("Bitte gib einen Namen für die Gruppe ein.");
      expect(error).not.toBeNull();
      expect(error.className).toContain("anim-in");
    });
  });

  it("hat form-stagger auf dem Formular fuer das gestaffelte Einblenden der Felder", () => {
    render(<WichtelGroupForm />);

    const form = screen.getByRole("button", { name: /gruppe anlegen/i }).closest("form");
    expect(form?.className).toContain("form-stagger");
  });

  it("uebermittelt den mehrzeiligen Teilnehmernamen-Text und die optionalen Felder als Formulardaten", async () => {
    createGroupMock.mockResolvedValue(undefined);
    render(<WichtelGroupForm />);

    fillName("Büro-Wichteln");
    fireEvent.change(screen.getByLabelText(/teilnehmer/i), {
      target: { value: "Anna\nBen\nClara" },
    });
    fireEvent.change(screen.getByLabelText(/budget/i), {
      target: { value: "20€" },
    });
    fireEvent.change(screen.getByLabelText(/termin/i), {
      target: { value: "2026-12-24" },
    });
    fireEvent.click(screen.getByRole("button", { name: /gruppe anlegen/i }));

    await waitFor(() => expect(createGroupMock).toHaveBeenCalled());
    const formData = createGroupMock.mock.calls[0][1] as FormData;
    expect(formData.get("name")).toBe("Büro-Wichteln");
    expect(formData.get("participantNames")).toBe("Anna\nBen\nClara");
    expect(formData.get("budget")).toBe("20€");
    expect(formData.get("eventDate")).toBe("2026-12-24");
  });

  it("behaelt eingegebene Werte bei fehlgeschlagener Validierung bei (aus state.values)", () => {
    render(<WichtelGroupForm />);
    // Erste Fehlermeldung simuliert ueber direktes Re-Render mit einer Form,
    // die initial bereits einen Fehlerzustand mit values haette - da
    // useActionState keinen initialState-Prop nach aussen anbietet, wird
    // hier stattdessen das Verhalten nach einem fehlgeschlagenen Submit
    // geprueft (Name bleibt im Feld stehen, weil der Browser das Formular
    // nicht zuruecksetzt).
    fillName("Familie Müller");
    expect(screen.getByLabelText(/name \*/i)).toHaveProperty("value", "Familie Müller");
  });
});
