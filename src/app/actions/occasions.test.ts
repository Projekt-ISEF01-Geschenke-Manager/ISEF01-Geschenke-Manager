import { describe, it, expect, vi, beforeEach } from "vitest";
import { SYSTEM_OCCASION_NAMES } from "@/lib/occasion-constants";

const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string, type?: string) => revalidatePathMock(path, type),
}));

const insertMock = vi.fn();
const updateEqMock = vi.fn();
const deleteEqMock = vi.fn();
const selectEqMock = vi.fn();
const selectEqSingleMock = vi.fn();
const selectEqNeqMock = vi.fn();
const getUserMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: getUserMock },
    from: (table: string) => ({
      select: (columns: string) => ({
        eq: (column: string, value: unknown) => ({
          then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
            selectEqMock(table, columns, column, value).then(resolve, reject),
          single: () => selectEqSingleMock(table, columns, column, value),
          neq: (column2: string, value2: unknown) =>
            selectEqNeqMock(table, columns, column, value, column2, value2),
        }),
      }),
      insert: (values: unknown) => insertMock(table, values),
      update: (values: unknown) => ({
        eq: (column: string, value: unknown) => updateEqMock(table, values, column, value),
      }),
      delete: () => ({
        eq: (column: string, value: unknown) => deleteEqMock(table, column, value),
      }),
    }),
  }),
}));

const { createOccasion, updateOccasion, deleteOccasion } = await import("./occasions");

function formData(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

const validFields = { name: "Muttertag", day: "12", month: "5" };

describe("SYSTEM_OCCASION_NAMES", () => {
  it("enthält Weihnachten und Geburtstag", () => {
    expect(SYSTEM_OCCASION_NAMES).toEqual(["Weihnachten", "Geburtstag"]);
  });
});

describe("createOccasion", () => {
  beforeEach(() => {
    insertMock.mockClear().mockResolvedValue({ error: null });
    selectEqMock.mockReset().mockResolvedValue({ data: [], error: null });
    getUserMock.mockReset().mockResolvedValue({ data: { user: { id: "user-1" } } });
  });

  it("lehnt leeren Namen ab, kein Insert", async () => {
    const state = await createOccasion(undefined, formData({ ...validFields, name: "" }));
    expect(state?.error).toBeTruthy();
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('lehnt den Namen "Weihnachten" ab (exakt), kein Insert', async () => {
    const state = await createOccasion(
      undefined,
      formData({ ...validFields, name: "Weihnachten" }),
    );
    expect(state?.error).toBe("Dieser Name ist reserviert.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('lehnt den Namen "weihnachten" ab (andere Schreibweise), kein Insert', async () => {
    const state = await createOccasion(
      undefined,
      formData({ ...validFields, name: "weihnachten" }),
    );
    expect(state?.error).toBe("Dieser Name ist reserviert.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("lehnt fehlenden Tag ab, kein Insert", async () => {
    const state = await createOccasion(undefined, formData({ ...validFields, day: "" }));
    expect(state?.error).toBeTruthy();
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("lehnt fehlenden Monat ab, kein Insert", async () => {
    const state = await createOccasion(undefined, formData({ ...validFields, month: "" }));
    expect(state?.error).toBeTruthy();
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("lehnt Tag 31 bei Monat 4 (April) ab, kein Insert", async () => {
    const state = await createOccasion(
      undefined,
      formData({ ...validFields, day: "31", month: "4" }),
    );
    expect(state?.error).toBeTruthy();
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("prüft vor dem Insert auf vorhandene Namen (case-insensitiv/getrimmt), kein Insert bei Treffer", async () => {
    selectEqMock.mockResolvedValue({ data: [{ name: " muttertag " }], error: null });
    const state = await createOccasion(undefined, formData(validFields));
    expect(state?.error).toBe("Diesen Anlass gibt es schon.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("legt bei gültigen Werten an, success: true, revalidatePath", async () => {
    const state = await createOccasion(undefined, formData(validFields));
    expect(insertMock).toHaveBeenCalledWith("occasions", {
      user_id: "user-1",
      name: "Muttertag",
      recurring_day: 12,
      recurring_month: 5,
    });
    expect(state?.success).toBe(true);
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });
});

describe("updateOccasion", () => {
  beforeEach(() => {
    updateEqMock.mockClear().mockResolvedValue({ error: null });
    selectEqSingleMock.mockReset().mockResolvedValue({ data: { name: "Muttertag" }, error: null });
    selectEqNeqMock.mockReset().mockResolvedValue({ data: [], error: null });
    getUserMock.mockReset().mockResolvedValue({ data: { user: { id: "user-1" } } });
  });

  it("lädt den bestehenden Namen zuerst; ist er ein System-Anlass -> Fehler, kein Update", async () => {
    selectEqSingleMock.mockResolvedValue({ data: { name: "Weihnachten" }, error: null });
    const state = await updateOccasion("occ-1", undefined, formData(validFields));
    expect(state?.error).toBe("Dieser Anlass kann nicht bearbeitet werden.");
    expect(updateEqMock).not.toHaveBeenCalled();
  });

  it('lehnt den bestehenden System-Anlass auch bei anderer Schreibweise ab ("weihnachten"), kein Update', async () => {
    selectEqSingleMock.mockResolvedValue({ data: { name: "weihnachten" }, error: null });
    const state = await updateOccasion("occ-1", undefined, formData(validFields));
    expect(state?.error).toBe("Dieser Anlass kann nicht bearbeitet werden.");
    expect(updateEqMock).not.toHaveBeenCalled();
  });

  it('lehnt ein Umbenennen in "Weihnachten" ab, kein Update', async () => {
    const state = await updateOccasion(
      "occ-1",
      undefined,
      formData({ ...validFields, name: "Weihnachten" }),
    );
    expect(state?.error).toBe("Dieser Name ist reserviert.");
    expect(updateEqMock).not.toHaveBeenCalled();
  });

  it("meldet 'Anlass nicht gefunden.', wenn es die occasionId gar nicht gibt, kein Update", async () => {
    selectEqSingleMock.mockResolvedValue({ data: null, error: null });
    const state = await updateOccasion("occ-fremd", undefined, formData(validFields));
    expect(state?.error).toBe("Anlass nicht gefunden.");
    expect(updateEqMock).not.toHaveBeenCalled();
  });

  it("prüft vor dem Update auf vorhandene Namen bei anderen Anlässen (case-insensitiv/getrimmt), kein Update bei Treffer", async () => {
    selectEqNeqMock.mockResolvedValue({ data: [{ name: " jubiläum " }], error: null });
    const state = await updateOccasion(
      "occ-1",
      undefined,
      formData({ ...validFields, name: "Jubiläum" }),
    );
    expect(state?.error).toBe("Diesen Anlass gibt es schon.");
    expect(updateEqMock).not.toHaveBeenCalled();
    expect(selectEqNeqMock).toHaveBeenCalledWith(
      "occasions",
      "name",
      "user_id",
      "user-1",
      "id",
      "occ-1",
    );
  });

  it("lehnt leeren Namen ab wie createOccasion, kein Update", async () => {
    const state = await updateOccasion(
      "occ-1",
      undefined,
      formData({ ...validFields, name: "" }),
    );
    expect(state?.error).toBeTruthy();
    expect(updateEqMock).not.toHaveBeenCalled();
  });

  it("lehnt fehlendes Datum ab wie createOccasion, kein Update", async () => {
    const state = await updateOccasion(
      "occ-1",
      undefined,
      formData({ ...validFields, month: "" }),
    );
    expect(state?.error).toBeTruthy();
    expect(updateEqMock).not.toHaveBeenCalled();
  });

  it("lehnt ungültige Tag/Monat-Kombination ab wie createOccasion, kein Update", async () => {
    const state = await updateOccasion(
      "occ-1",
      undefined,
      formData({ ...validFields, day: "31", month: "4" }),
    );
    expect(state?.error).toBeTruthy();
    expect(updateEqMock).not.toHaveBeenCalled();
  });

  it("aktualisiert bei gültigen Werten name/recurring_day/recurring_month, success: true", async () => {
    const state = await updateOccasion("occ-1", undefined, formData(validFields));
    expect(updateEqMock).toHaveBeenCalledWith(
      "occasions",
      { name: "Muttertag", recurring_day: 12, recurring_month: 5 },
      "id",
      "occ-1",
    );
    expect(state?.success).toBe(true);
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });
});

describe("deleteOccasion", () => {
  beforeEach(() => {
    deleteEqMock.mockClear().mockResolvedValue({ error: null });
    selectEqSingleMock.mockReset().mockResolvedValue({ data: { name: "Muttertag" }, error: null });
  });

  it("lädt den bestehenden Namen zuerst; ist er ein System-Anlass -> Fehler, kein Delete", async () => {
    selectEqSingleMock.mockResolvedValue({ data: { name: "Weihnachten" }, error: null });
    const state = await deleteOccasion("occ-1");
    expect(state?.error).toBe("Dieser Anlass kann nicht gelöscht werden.");
    expect(deleteEqMock).not.toHaveBeenCalled();
  });

  it('lehnt den System-Anlass auch bei anderer Schreibweise ab ("geburtstag"), kein Delete', async () => {
    selectEqSingleMock.mockResolvedValue({ data: { name: "geburtstag" }, error: null });
    const state = await deleteOccasion("occ-1");
    expect(state?.error).toBe("Dieser Anlass kann nicht gelöscht werden.");
    expect(deleteEqMock).not.toHaveBeenCalled();
  });

  it("meldet 'Anlass nicht gefunden.', wenn es die occasionId gar nicht gibt, kein Delete", async () => {
    selectEqSingleMock.mockResolvedValue({ data: null, error: null });
    const state = await deleteOccasion("occ-fremd");
    expect(state?.error).toBe("Anlass nicht gefunden.");
    expect(deleteEqMock).not.toHaveBeenCalled();
  });

  it("löscht bei vorhandenem eigenem Anlass, kein Fehler, revalidatePath", async () => {
    const state = await deleteOccasion("occ-1");
    expect(deleteEqMock).toHaveBeenCalledWith("occasions", "id", "occ-1");
    expect(state).toBeUndefined();
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("gibt die Fehlermeldung der Datenbank zurück, wenn das Löschen fehlschlägt", async () => {
    deleteEqMock.mockResolvedValue({ error: { message: "DB-Fehler" } });
    const state = await deleteOccasion("occ-1");
    expect(state?.error).toBe("Der Anlass konnte nicht gelöscht werden.");
  });
});
