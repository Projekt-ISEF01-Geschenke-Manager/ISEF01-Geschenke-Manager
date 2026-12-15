import { describe, it, expect, vi, beforeEach } from "vitest";

const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string, type?: string) => revalidatePathMock(path, type),
}));

const insertMock = vi.fn();
const updateMock = vi.fn();
const deleteMock = vi.fn();
const getUserMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: getUserMock },
    from: (table: string) => ({
      insert: (values: unknown) => insertMock(table, values),
      update: (values: unknown) => ({
        eq: (column: string, value: unknown) =>
          updateMock(table, values, column, value),
      }),
      delete: () => ({
        eq: (column: string, value: unknown) =>
          deleteMock(table, column, value),
      }),
    }),
  }),
}));

const { addGiftTask, toggleGiftTask, deleteGiftTask } = await import(
  "./gift-tasks"
);
const { MAX_GIFT_TASK_TITLE_LENGTH } = await import("@/lib/gift-task");

function formData(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

beforeEach(() => {
  revalidatePathMock.mockReset();
  insertMock.mockReset();
  updateMock.mockReset();
  deleteMock.mockReset();
  getUserMock.mockReset().mockResolvedValue({ data: { user: { id: "user-1" } } });
});

describe("addGiftTask", () => {
  it("legt die Aufgabe mit user_id, gift_id und getrimmtem Titel an", async () => {
    insertMock.mockResolvedValue({ error: null });

    const result = await addGiftTask(
      "gift-1",
      undefined,
      formData({ title: "  Karte schreiben  " }),
    );

    expect(result).toEqual({ success: true });
    expect(insertMock).toHaveBeenCalledWith("gift_tasks", {
      user_id: "user-1",
      gift_id: "gift-1",
      title: "Karte schreiben",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it.each(["", "   "])("lehnt den leeren Titel %j ab", async (title) => {
    const result = await addGiftTask("gift-1", undefined, formData({ title }));

    expect(result?.error).toBe("Bitte gib eine Aufgabe ein.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("lehnt 201 Zeichen ab und nimmt genau 200 an", async () => {
    insertMock.mockResolvedValue({ error: null });

    const tooLong = await addGiftTask(
      "gift-1",
      undefined,
      formData({ title: "a".repeat(MAX_GIFT_TASK_TITLE_LENGTH + 1) }),
    );
    expect(tooLong?.error).toBe("Die Aufgabe darf höchstens 200 Zeichen lang sein.");
    expect(insertMock).not.toHaveBeenCalled();

    const exact = await addGiftTask(
      "gift-1",
      undefined,
      formData({ title: "a".repeat(MAX_GIFT_TASK_TITLE_LENGTH) }),
    );
    expect(exact).toEqual({ success: true });
  });

  it("meldet einen Fehler statt zu crashen, wenn title fehlt oder eine Datei ist", async () => {
    const missing = await addGiftTask("gift-1", undefined, new FormData());
    expect(missing?.error).toBe("Bitte gib eine Aufgabe ein.");

    const fd = new FormData();
    fd.set("title", new File(["x"], "x.txt"));
    const file = await addGiftTask("gift-1", undefined, fd);
    expect(file?.error).toBe("Bitte gib eine Aufgabe ein.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("gibt die Supabase-Fehlermeldung zurück", async () => {
    insertMock.mockResolvedValue({ error: { message: "db down" } });

    const result = await addGiftTask("gift-1", undefined, formData({ title: "Einpacken" }));

    expect(result).toEqual({ error: "Die Aufgabe konnte nicht gespeichert werden." });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("meldet einen Fehler, wenn niemand angemeldet ist", async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });

    const result = await addGiftTask("gift-1", undefined, formData({ title: "Einpacken" }));

    expect(result?.error).toBe("Bitte melde dich erneut an.");
    expect(insertMock).not.toHaveBeenCalled();
  });
});

describe("toggleGiftTask", () => {
  it("setzt done für die Aufgabe", async () => {
    updateMock.mockResolvedValue({ error: null });

    await toggleGiftTask("task-1", true);

    expect(updateMock).toHaveBeenCalledWith("gift_tasks", { done: true }, "id", "task-1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("wirft bei einem Supabase-Fehler", async () => {
    updateMock.mockResolvedValue({ error: { message: "db down" } });

    await expect(toggleGiftTask("task-1", false)).rejects.toThrow("db down");
  });
});

describe("deleteGiftTask", () => {
  it("löscht die Aufgabe und gibt bei Erfolg undefined zurück", async () => {
    deleteMock.mockResolvedValue({ error: null });

    const result = await deleteGiftTask("task-1");

    expect(result).toBeUndefined();
    expect(deleteMock).toHaveBeenCalledWith("gift_tasks", "id", "task-1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("gibt bei einem Supabase-Fehler { error } zurück", async () => {
    deleteMock.mockResolvedValue({ error: { message: "db down" } });

    const result = await deleteGiftTask("task-1");

    expect(result).toEqual({ error: "Die Aufgabe konnte nicht gelöscht werden." });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});
