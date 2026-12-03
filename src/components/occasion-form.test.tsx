// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { OccasionForm } from "./occasion-form";

const createOccasionMock = vi.fn();
const updateOccasionMock = vi.fn();
vi.mock("@/app/actions/occasions", () => ({
  createOccasion: (...args: unknown[]) => createOccasionMock(...args),
  updateOccasion: (...args: unknown[]) => updateOccasionMock(...args),
}));

afterEach(() => {
  cleanup();
  createOccasionMock.mockReset();
  updateOccasionMock.mockReset();
});

function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText(/name \*/i), {
    target: { value: "Muttertag" },
  });
  fireEvent.change(screen.getByLabelText(/tag/i), { target: { value: "12" } });
  fireEvent.change(screen.getByLabelText(/monat/i), { target: { value: "5" } });
}

describe("OccasionForm", () => {
  it("zeigt ohne occasion-Prop den Button 'Anlass anlegen' und bindet createOccasion", async () => {
    createOccasionMock.mockResolvedValue({ success: true });
    render(<OccasionForm />);

    expect(screen.getByRole("button", { name: "Anlass anlegen" })).not.toBeNull();

    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Anlass anlegen" }));

    await waitFor(() => expect(createOccasionMock).toHaveBeenCalled());
  });

  it("zeigt mit occasion-Prop den Button 'Speichern', vorbefüllt, und bindet updateOccasion", async () => {
    updateOccasionMock.mockResolvedValue({ success: true });
    render(
      <OccasionForm
        occasion={{ id: "occ-1", name: "Muttertag", recurringDay: 12, recurringMonth: 5 }}
      />,
    );

    expect(screen.getByRole("button", { name: "Speichern" })).not.toBeNull();
    expect(screen.getByLabelText(/name \*/i)).toHaveProperty("value", "Muttertag");
    expect(screen.getByLabelText(/tag/i)).toHaveProperty("value", "12");
    expect(screen.getByLabelText(/monat/i)).toHaveProperty("value", "5");

    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));

    await waitFor(() => expect(updateOccasionMock).toHaveBeenCalled());
    expect(updateOccasionMock.mock.calls[0][0]).toBe("occ-1");
  });

  it("zeigt bei occasion.recurringDay/recurringMonth === null leere Felder statt zu crashen", () => {
    render(
      <OccasionForm
        occasion={{ id: "occ-2", name: "Jubiläum", recurringDay: null, recurringMonth: null }}
      />,
    );

    expect(screen.getByLabelText(/tag/i)).toHaveProperty("value", "");
    expect(screen.getByLabelText(/monat/i)).toHaveProperty("value", "");
  });

  it("zeigt eine Fehlermeldung aus dem Server-Action-State an", async () => {
    createOccasionMock.mockResolvedValue({ error: "Diesen Anlass gibt es schon." });
    render(<OccasionForm />);

    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Anlass anlegen" }));

    await waitFor(() =>
      expect(screen.getByText("Diesen Anlass gibt es schon.")).not.toBeNull(),
    );
  });

  it("ruft onSuccess auf, sobald das Anlegen erfolgreich war", async () => {
    createOccasionMock.mockResolvedValue({ success: true });
    const onSuccess = vi.fn();
    render(<OccasionForm onSuccess={onSuccess} />);

    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Anlass anlegen" }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it("ruft onSuccess NICHT auf, wenn das Anlegen fehlschlägt", async () => {
    createOccasionMock.mockResolvedValue({ error: "db down" });
    const onSuccess = vi.fn();
    render(<OccasionForm onSuccess={onSuccess} />);

    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Anlass anlegen" }));

    await waitFor(() => expect(screen.getByText("db down")).not.toBeNull());
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
