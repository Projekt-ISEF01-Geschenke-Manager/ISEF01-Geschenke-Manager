// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { GiftTaskList } from "./gift-task-list";
import type { GiftTask } from "@/lib/gift-task";

const addGiftTaskMock = vi.fn();
const toggleGiftTaskMock = vi.fn();
const deleteGiftTaskMock = vi.fn();
vi.mock("@/app/actions/gift-tasks", () => ({
  addGiftTask: (...args: unknown[]) => addGiftTaskMock(...args),
  toggleGiftTask: (...args: unknown[]) => toggleGiftTaskMock(...args),
  deleteGiftTask: (...args: unknown[]) => deleteGiftTaskMock(...args),
}));

afterEach(() => {
  cleanup();
  addGiftTaskMock.mockReset();
  toggleGiftTaskMock.mockReset();
  deleteGiftTaskMock.mockReset();
});

function openForm() {
  fireEvent.click(screen.getByRole("button", { name: "+ Aufgabe hinzufügen" }));
}

const tasks: GiftTask[] = [
  { id: "task-1", title: "Größe klären", done: true },
  { id: "task-2", title: "Karte schreiben", done: false },
];

describe("GiftTaskList", () => {
  it("ist ohne Aufgaben eingeklappt: nur die Zeile mit '+ Aufgabe hinzufügen'", () => {
    render(<GiftTaskList giftId="gift-1" tasks={[]} />);

    expect(screen.getByRole("button", { name: "+ Aufgabe hinzufügen" })).not.toBeNull();
    expect(screen.queryByRole("textbox", { name: "Neue Aufgabe" })).toBeNull();
    expect(screen.queryByRole("button", { name: "+ Einpacken" })).toBeNull();
  });

  it("klappt per Klick auf, erklärt den Bereich und zeigt Feld und Vorschläge", () => {
    render(<GiftTaskList giftId="gift-1" tasks={[]} />);

    openForm();

    expect(screen.getByText(/Was ist bei dieser Idee noch zu tun\?/)).not.toBeNull();
    expect(screen.getByRole("textbox", { name: "Neue Aufgabe" })).not.toBeNull();
    for (const name of ["Bestellen", "Einpacken", "Karte schreiben", "Größe klären"]) {
      expect(screen.getByRole("button", { name: `+ ${name}` })).not.toBeNull();
    }
  });

  it("ist mit Aufgaben direkt aufgeklappt, ohne die Einklapp-Zeile", () => {
    render(<GiftTaskList giftId="gift-1" tasks={tasks} />);

    expect(screen.queryByRole("button", { name: "+ Aufgabe hinzufügen" })).toBeNull();
    expect(screen.getByText(/Was ist bei dieser Idee noch zu tun\?/)).not.toBeNull();
    expect(screen.getByRole("textbox", { name: "Neue Aufgabe" })).not.toBeNull();
  });

  it("Klick auf einen Vorschlag legt die Aufgabe über addGiftTask an", async () => {
    addGiftTaskMock.mockResolvedValue({ success: true });
    render(<GiftTaskList giftId="gift-1" tasks={[]} />);

    openForm();
    fireEvent.click(screen.getByRole("button", { name: "+ Einpacken" }));

    await waitFor(() => expect(addGiftTaskMock).toHaveBeenCalledTimes(1));
    const [giftId, , formData] = addGiftTaskMock.mock.calls[0] as [string, unknown, FormData];
    expect(giftId).toBe("gift-1");
    expect(formData.get("title")).toBe("Einpacken");
  });

  it("blendet Vorschläge aus, die es als Aufgabe schon gibt (Groß-/Kleinschreibung egal)", () => {
    render(
      <GiftTaskList
        giftId="gift-1"
        tasks={[{ id: "task-9", title: "einpacken", done: false }]}
      />,
    );

    expect(screen.queryByRole("button", { name: "+ Einpacken" })).toBeNull();
    expect(screen.getByRole("button", { name: "+ Bestellen" })).not.toBeNull();
  });

  it("zeigt Aufgaben mit Kästchen, erledigte sind angehakt", () => {
    render(<GiftTaskList giftId="gift-1" tasks={tasks} />);

    const done = screen.getByRole("checkbox", { name: "Größe klären" }) as HTMLInputElement;
    const open = screen.getByRole("checkbox", { name: "Karte schreiben" }) as HTMLInputElement;
    expect(done.checked).toBe(true);
    expect(open.checked).toBe(false);
  });

  it("Klick auf das Kästchen ruft toggleGiftTask mit dem neuen Zustand auf", async () => {
    toggleGiftTaskMock.mockResolvedValue(undefined);
    render(<GiftTaskList giftId="gift-1" tasks={tasks} />);

    fireEvent.click(screen.getByRole("checkbox", { name: "Karte schreiben" }));
    await waitFor(() => expect(toggleGiftTaskMock).toHaveBeenCalledWith("task-2", true));

    fireEvent.click(screen.getByRole("checkbox", { name: "Größe klären" }));
    await waitFor(() => expect(toggleGiftTaskMock).toHaveBeenCalledWith("task-1", false));
  });

  it("Löschen-Button hat ein sprechendes Label und ruft deleteGiftTask auf", async () => {
    deleteGiftTaskMock.mockResolvedValue(undefined);
    render(<GiftTaskList giftId="gift-1" tasks={tasks} />);

    fireEvent.click(screen.getByRole("button", { name: "Aufgabe „Karte schreiben“ löschen" }));

    await waitFor(() => expect(deleteGiftTaskMock).toHaveBeenCalledWith("task-2"));
  });

  it("zeigt die Fehlermeldung, wenn das Löschen fehlschlägt", async () => {
    deleteGiftTaskMock.mockResolvedValue({ error: "db down" });
    render(<GiftTaskList giftId="gift-1" tasks={tasks} />);

    fireEvent.click(screen.getByRole("button", { name: "Aufgabe „Karte schreiben“ löschen" }));

    expect(await screen.findByText("db down")).not.toBeNull();
  });

  it("Hinzufügen sendet den Titel an die an die Idee gebundene addGiftTask-Action", async () => {
    addGiftTaskMock.mockResolvedValue({ success: true });
    render(<GiftTaskList giftId="gift-1" tasks={[]} />);
    openForm();

    fireEvent.change(screen.getByRole("textbox", { name: "Neue Aufgabe" }), {
      target: { value: "Einpacken" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Hinzufügen" }));

    await waitFor(() => expect(addGiftTaskMock).toHaveBeenCalledTimes(1));
    const [giftId, , formData] = addGiftTaskMock.mock.calls[0] as [string, unknown, FormData];
    expect(giftId).toBe("gift-1");
    expect(formData.get("title")).toBe("Einpacken");
  });

  it("sperrt den Button und zeigt 'Wird hinzugefügt …' während des Absendens", async () => {
    // Erst am Ende aufloesen, sonst haengt die offene Aktion in den naechsten Test hinein.
    let finish: (value: unknown) => void = () => {};
    addGiftTaskMock.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<GiftTaskList giftId="gift-1" tasks={[]} />);
    openForm();

    fireEvent.change(screen.getByRole("textbox", { name: "Neue Aufgabe" }), {
      target: { value: "Einpacken" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Hinzufügen" }));

    const pending = await screen.findByRole("button", { name: "Wird hinzugefügt …" });
    expect((pending as HTMLButtonElement).disabled).toBe(true);

    finish({ success: true });
    await screen.findByRole("button", { name: "Hinzufügen" });
  });

  it("zeigt die Fehlermeldung aus dem Action-Zustand", async () => {
    addGiftTaskMock.mockResolvedValue({ error: "Bitte gib eine Aufgabe ein." });
    render(<GiftTaskList giftId="gift-1" tasks={[]} />);
    openForm();

    fireEvent.click(screen.getByRole("button", { name: "Hinzufügen" }));

    expect(await screen.findByText("Bitte gib eine Aufgabe ein.")).not.toBeNull();
  });
});
