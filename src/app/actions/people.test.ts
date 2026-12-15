import { describe, it, expect, vi, beforeEach } from "vitest";

const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string, type?: string) => revalidatePathMock(path, type),
}));

const redirectMock = vi.fn();
vi.mock("next/navigation", () => ({
  redirect: (path: string) => redirectMock(path),
}));

const insertMock = vi.fn();
const updateMock = vi.fn();
const deleteMock = vi.fn();
const selectMock = vi.fn();
const eqMockForUpdate = vi.fn((...args: unknown[]) => updateMock(...args));
const eqMockForDelete = vi.fn((...args: unknown[]) => deleteMock(...args));
const eqMockForSelect = vi.fn((...args: unknown[]) => selectMock(...args));
const getUserMock = vi.fn();
const removeStorageMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: getUserMock },
    from: (table: string) => ({
      insert: (values: unknown) => insertMock(table, values),
      select: (columns: string) => ({
        eq: (column: string, value: unknown) =>
          eqMockForSelect(table, columns, column, value),
      }),
      update: (values: unknown) => ({
        eq: (column: string, value: unknown) =>
          eqMockForUpdate(table, values, column, value),
      }),
      delete: () => ({
        eq: (column: string, value: unknown) =>
          eqMockForDelete(table, column, value),
      }),
    }),
    storage: {
      from: (bucket: string) => ({
        remove: (paths: string[]) => removeStorageMock(bucket, paths),
      }),
    },
  }),
}));

const { createPerson, updatePerson, deletePerson } = await import("./people");

function formData(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

const validFields = {
  name: "Oma Erna",
  birthdayDay: "14",
  birthdayMonth: "11",
  birthdayYear: "1960",
  interests: "Garten, Kochen",
  notes: "Mag keine Süßigkeiten mehr.",
};

describe("createPerson", () => {
  beforeEach(() => {
    revalidatePathMock.mockClear();
    insertMock.mockReset();
    getUserMock.mockReset();
    getUserMock.mockResolvedValue({ data: { user: { id: "user-1" } } });
  });

  it("lehnt einen fehlenden Namen ab", async () => {
    const result = await createPerson(undefined, formData({ ...validFields, name: "" }));
    expect(result?.error).toBe("Bitte gib einen Namen ein.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("lehnt Tag ohne Monat ab (und umgekehrt)", async () => {
    const result = await createPerson(
      undefined,
      formData({ ...validFields, birthdayMonth: "" }),
    );
    expect(result?.error).toBe(
      "Bitte Tag und Monat des Geburtstags zusammen angeben.",
    );
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("lehnt einen kalendarisch unmöglichen Tag ab (31. Februar)", async () => {
    const result = await createPerson(
      undefined,
      formData({ ...validFields, birthdayDay: "31", birthdayMonth: "2" }),
    );
    expect(result?.error).toBe("Dieser Tag gibt es in diesem Monat nicht.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("erlaubt den 29. Februar (Jahr optional, kann Schaltjahr sein)", async () => {
    insertMock.mockResolvedValue({ error: null });
    const result = await createPerson(
      undefined,
      formData({
        ...validFields,
        birthdayDay: "29",
        birthdayMonth: "2",
        birthdayYear: "",
      }),
    );
    expect(result).toEqual({ success: true });
    expect(insertMock).toHaveBeenCalledWith(
      "people",
      expect.objectContaining({ birthday_day: 29, birthday_month: 2, birthday_year: null }),
    );
  });

  it("lehnt ein unplausibles Geburtsjahr ab", async () => {
    const result = await createPerson(
      undefined,
      formData({ ...validFields, birthdayYear: "1800" }),
    );
    expect(result?.error).toBe("Das Geburtsjahr muss zwischen 1900 und 2100 liegen.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("erlaubt einen Namen ganz ohne Geburtstag", async () => {
    insertMock.mockResolvedValue({ error: null });
    const result = await createPerson(
      undefined,
      formData({
        name: "Mama",
        birthdayDay: "",
        birthdayMonth: "",
        birthdayYear: "",
        interests: "",
        notes: "",
      }),
    );
    expect(result).toEqual({ success: true });
    expect(insertMock).toHaveBeenCalledWith(
      "people",
      expect.objectContaining({
        birthday_day: null,
        birthday_month: null,
        birthday_year: null,
        interests: [],
        notes: null,
      }),
    );
  });

  it("zerlegt Interessen an Kommas und trimmt sie", async () => {
    insertMock.mockResolvedValue({ error: null });
    await createPerson(
      undefined,
      formData({ ...validFields, interests: " Garten ,Kochen,, Lesen " }),
    );
    expect(insertMock).toHaveBeenCalledWith(
      "people",
      expect.objectContaining({ interests: ["Garten", "Kochen", "Lesen"] }),
    );
  });

  it("legt bei gültigen Daten die Person für die eingeloggte Nutzer:in an", async () => {
    insertMock.mockResolvedValue({ error: null });
    const result = await createPerson(undefined, formData(validFields));

    expect(result).toEqual({ success: true });
    expect(insertMock).toHaveBeenCalledWith("people", {
      user_id: "user-1",
      name: "Oma Erna",
      birthday_day: 14,
      birthday_month: 11,
      birthday_year: 1960,
      interests: ["Garten", "Kochen"],
      notes: "Mag keine Süßigkeiten mehr.",
      reminders_enabled: false,
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("gibt einen Fehler zurück, wenn niemand eingeloggt ist", async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });
    const result = await createPerson(undefined, formData(validFields));
    expect(result?.error).toBe("Bitte melde dich erneut an.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("gibt einen Supabase-Fehler weiter, statt die Übersicht zu aktualisieren", async () => {
    revalidatePathMock.mockClear();
    insertMock.mockResolvedValue({ error: { message: "db down" } });
    const result = await createPerson(undefined, formData(validFields));
    expect(result?.error).toBe("Die Person konnte nicht gespeichert werden.");
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("speichert reminders_enabled=false, wenn die Checkbox nicht angehakt ist", async () => {
    insertMock.mockResolvedValue({ error: null });
    // "remindersEnabled" bewusst nicht in den Feldern (unangehakte Checkbox)
    await createPerson(undefined, formData(validFields));
    expect(insertMock).toHaveBeenCalledWith(
      "people",
      expect.objectContaining({ reminders_enabled: false }),
    );
  });

  it("speichert reminders_enabled=true, wenn die Checkbox angehakt ist", async () => {
    insertMock.mockResolvedValue({ error: null });
    await createPerson(undefined, formData({ ...validFields, remindersEnabled: "on" }));
    expect(insertMock).toHaveBeenCalledWith(
      "people",
      expect.objectContaining({ reminders_enabled: true }),
    );
  });
});

describe("updatePerson", () => {
  beforeEach(() => {
    revalidatePathMock.mockClear();
    updateMock.mockReset();
  });

  it("aktualisiert die richtige Person per id", async () => {
    updateMock.mockResolvedValue({ error: null });
    const result = await updatePerson("person-42", undefined, formData(validFields));

    expect(result).toEqual({ success: true });
    expect(updateMock).toHaveBeenCalledWith(
      "people",
      expect.objectContaining({ name: "Oma Erna" }),
      "id",
      "person-42",
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("validiert genauso wie beim Anlegen", async () => {
    const result = await updatePerson(
      "person-42",
      undefined,
      formData({ ...validFields, name: "" }),
    );
    expect(result?.error).toBe("Bitte gib einen Namen ein.");
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("gibt einen Supabase-Fehler weiter, statt die Übersicht zu aktualisieren", async () => {
    revalidatePathMock.mockClear();
    updateMock.mockResolvedValue({ error: { message: "db down" } });
    const result = await updatePerson("person-42", undefined, formData(validFields));
    expect(result?.error).toBe("Die Person konnte nicht gespeichert werden.");
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

describe("deletePerson", () => {
  beforeEach(() => {
    selectMock.mockReset().mockResolvedValue({ data: [], error: null });
    getUserMock.mockReset().mockResolvedValue({ data: { user: { id: "user-1" } } });
    removeStorageMock.mockReset().mockResolvedValue({ data: {}, error: null });
  });

  it("löscht über die id und aktualisiert die Übersicht", async () => {
    revalidatePathMock.mockClear();
    deleteMock.mockReset().mockResolvedValue({ error: null });

    const result = await deletePerson("person-42");

    expect(result).toEqual({ success: true });
    expect(deleteMock).toHaveBeenCalledWith("people", "id", "person-42");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("leitet weiter, wenn redirectTo übergeben wurde, statt success:true zurückzugeben", async () => {
    revalidatePathMock.mockClear();
    redirectMock.mockClear();
    deleteMock.mockReset().mockResolvedValue({ error: null });

    await deletePerson("person-42", "/dashboard");

    expect(redirectMock).toHaveBeenCalledWith("/dashboard");
  });

  it.each(["https://evil.example", "//evil.example", "//x.invalid", "/..//evil.example", "/a/..//evil.example/x", "/.//evil.example", "/\\evil.example", "javascript:alert(1)", "/\t/evil.example", "/\n/evil.example", "/\r/evil.example", "/\t\\evil.example"])(
    "leitet NICHT auf das fremde Ziel %s weiter",
    async (target) => {
      redirectMock.mockClear();
      deleteMock.mockReset().mockResolvedValue({ error: null });

      const result = await deletePerson("person-42", target);

      expect(result).toEqual({ success: true });
      expect(redirectMock).not.toHaveBeenCalled();
    },
  );

  it("leitet auf einen Pfad mit Query-String weiter", async () => {
    redirectMock.mockClear();
    deleteMock.mockReset().mockResolvedValue({ error: null });

    await deletePerson("person-42", "/dashboard?x=1");

    expect(redirectMock).toHaveBeenCalledWith("/dashboard?x=1");
  });

  it("leitet NICHT weiter, wenn kein redirectTo übergeben wurde", async () => {
    redirectMock.mockClear();
    deleteMock.mockReset().mockResolvedValue({ error: null });

    const result = await deletePerson("person-42");

    expect(result).toEqual({ success: true });
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("gibt einen Fehler zurück und aktualisiert die Übersicht NICHT, wenn das Löschen fehlschlägt", async () => {
    revalidatePathMock.mockClear();
    deleteMock.mockReset().mockResolvedValue({ error: { message: "db down" } });

    const result = await deletePerson("person-42");

    expect(result).toEqual({ error: "Die Person konnte nicht gelöscht werden." });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("räumt die Bild-Dateien aller Ideen dieser Person aus dem Storage mit auf", async () => {
    revalidatePathMock.mockClear();
    deleteMock.mockReset().mockResolvedValue({ error: null });
    selectMock.mockResolvedValue({
      data: [{ id: "gift-1" }, { id: "gift-2" }],
      error: null,
    });

    await deletePerson("person-42");

    expect(eqMockForSelect).toHaveBeenCalledWith("gifts", "id", "person_id", "person-42");
    expect(removeStorageMock).toHaveBeenCalledWith("gift-images", [
      "user-1/gift-1",
      "user-1/gift-2",
    ]);
  });

  it("ruft den Storage nicht auf, wenn die Person keine Ideen hatte", async () => {
    revalidatePathMock.mockClear();
    deleteMock.mockReset().mockResolvedValue({ error: null });
    selectMock.mockResolvedValue({ data: [], error: null });

    await deletePerson("person-42");

    expect(removeStorageMock).not.toHaveBeenCalled();
  });

  it("löscht die Person trotzdem, wenn das Entfernen der Bild-Dateien fehlschlägt", async () => {
    revalidatePathMock.mockClear();
    deleteMock.mockReset().mockResolvedValue({ error: null });
    selectMock.mockResolvedValue({ data: [{ id: "gift-1" }], error: null });
    removeStorageMock.mockResolvedValue({ data: null, error: { message: "not found" } });

    const result = await deletePerson("person-42");

    expect(result).toEqual({ success: true });
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });
});
