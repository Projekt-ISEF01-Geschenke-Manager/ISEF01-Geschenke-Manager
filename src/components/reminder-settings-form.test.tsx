// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ReminderSettingsForm } from "./reminder-settings-form";

const updateReminderSettingsMock = vi.fn();
vi.mock("@/app/actions/settings", () => ({
  updateReminderSettings: (...args: unknown[]) =>
    updateReminderSettingsMock(...args),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  updateReminderSettingsMock.mockReset();
});

describe("ReminderSettingsForm", () => {
  it("zeigt beide Schalter mit den übergebenen Anfangswerten", () => {
    render(
      <ReminderSettingsForm
        initialRemindBirthdays={false}
        initialRemindChristmas={true}
      />,
    );
    expect(
      screen.getByRole("checkbox", { name: /geburtstagserinnerung/i }),
    ).toHaveProperty("checked", false);
    expect(
      screen.getByRole("checkbox", { name: /weihnachts-statusübersicht/i }),
    ).toHaveProperty("checked", true);
  });

  it("zeigt eine Erfolgsmeldung, wenn das Speichern erfolgreich war", async () => {
    updateReminderSettingsMock.mockResolvedValue({ success: true });
    render(
      <ReminderSettingsForm
        initialRemindBirthdays={true}
        initialRemindChristmas={true}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));

    await waitFor(() =>
      expect(screen.getByText(/gespeichert/i)).not.toBeNull(),
    );
  });

  it("blendet Erfolg nach drei Sekunden aus und startet bei erneutem Speichern neu", async () => {
    vi.useFakeTimers();
    updateReminderSettingsMock.mockImplementation(async () => ({ success: true }));
    const props = { initialRemindBirthdays: true, initialRemindChristmas: true };
    const { rerender } = render(<ReminderSettingsForm {...props} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    });
    expect(screen.getByRole("status").textContent).toContain("Einstellungen gespeichert");
    act(() => { vi.advanceTimersByTime(2000); });
    rerender(<ReminderSettingsForm {...props} />);
    act(() => { vi.advanceTimersByTime(999); });
    expect(screen.queryByRole("status")).not.toBeNull();
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.queryByRole("status")).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    });
    expect(screen.queryByRole("status")).not.toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: /geburtstagserinnerung/i }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("zeigt während eines erneuten Speichervorgangs keine alte Erfolgsmeldung", async () => {
    updateReminderSettingsMock.mockResolvedValueOnce({ success: true });
    let resolve!: (value: { success: boolean }) => void;
    updateReminderSettingsMock.mockImplementationOnce(() => new Promise((done) => { resolve = done; }));
    render(<ReminderSettingsForm initialRemindBirthdays initialRemindChristmas />);
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    await waitFor(() => expect(screen.queryByRole("status")).not.toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Wird gespeichert …" })).toHaveProperty("disabled", true));
    expect(screen.queryByRole("status")).toBeNull();
    await act(async () => { resolve({ success: true }); });
    expect(screen.queryByRole("status")).not.toBeNull();
  });

  it("zeigt eine Fehlermeldung aus dem Server-Action-State an", async () => {
    updateReminderSettingsMock.mockResolvedValue({ error: "kaputt" });
    render(
      <ReminderSettingsForm
        initialRemindBirthdays={true}
        initialRemindChristmas={true}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));

    await waitFor(() => expect(screen.getByText("kaputt")).not.toBeNull());
  });
});
