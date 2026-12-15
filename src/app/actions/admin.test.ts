import { describe, it, expect, vi, beforeEach } from "vitest";

const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string, type?: string) => revalidatePathMock(path, type),
}));

// requireAdmin() wird hier als Ganzes gemockt (nicht nur auth.getUser()) -
// sein eigenes Redirect-Verhalten bei fehlender Berechtigung ist bereits in
// server.test.ts abgedeckt. assertAdmin() in admin.ts delegiert bewusst 1:1
// an requireAdmin(), damit "nicht eingeloggt" und "eingeloggt, aber kein
// Admin" ueber denselben redirect("/")-Pfad laufen und nie unterscheidbar
// sind - der Mock bildet das nach, indem beide Nicht-Admin-Faelle denselben
// NEXT_REDIRECT-Fehler werfen (wie es requireUser()/requireAdmin() in echt
// per redirect("/") tun, siehe server.ts).
const requireAdminMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  requireAdmin: (...args: unknown[]) => requireAdminMock(...args),
}));

function rejectWithRedirect() {
  return Promise.reject(new Error("NEXT_REDIRECT:/"));
}

const removeImagesMock = vi.fn();
vi.mock("@/lib/remove-user-gift-images", () => ({
  removeUserGiftImages: (...args: unknown[]) => removeImagesMock(...args),
}));

const listUsersMock = vi.fn();
const getUserByIdMock = vi.fn();
const upsertMock = vi.fn();
const fromMock = vi.fn(() => ({ upsert: upsertMock }));
const TARGET_ID = "f0123456-789a-4bcd-8bef-0123456789ab";
const ADMIN_ID = "b0123456-789a-4bcd-8bef-0123456789ab";
const deleteUserMock = vi.fn();
const serviceClient = {
    from: fromMock,
    auth: {
      admin: {
        listUsers: (...args: unknown[]) => listUsersMock(...args),
        getUserById: (...args: unknown[]) => getUserByIdMock(...args),
        deleteUser: (...args: unknown[]) => deleteUserMock(...args),
      },
    },
};
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => serviceClient,
}));

const { listAllAccounts, deleteAccount } = await import("./admin");

function adminResult() {
  return { user: { id: ADMIN_ID, app_metadata: { is_admin: true } }, supabase: {} };
}

function accountUser(overrides: Record<string, unknown> = {}) {
  return {
    id: "user-1",
    email: "jemand@example.de",
    created_at: "2026-01-01T00:00:00Z",
    email_confirmed_at: "2026-01-02T00:00:00Z",
    app_metadata: {},
    ...overrides,
  };
}

describe("listAllAccounts", () => {
  beforeEach(() => {
    requireAdminMock.mockReset();
    listUsersMock.mockReset();
  });

  it("wirft/redirectet, wenn kein Admin (gleicher Pfad fuer 'kein Admin' und 'nicht eingeloggt', siehe assertAdmin())", async () => {
    requireAdminMock.mockImplementation(rejectWithRedirect);

    await expect(listAllAccounts()).rejects.toThrow(/NEXT_REDIRECT/);
    expect(listUsersMock).not.toHaveBeenCalled();
  });

  it("liefert bestaetigte, nicht-Test-Konten, Test-Accounts ausgefiltert", async () => {
    requireAdminMock.mockResolvedValue(adminResult());
    listUsersMock
      .mockResolvedValueOnce({
        data: {
          users: [
            accountUser({ id: "normal-1", email: "normal@example.de" }),
            accountUser({
              id: "test-1",
              email: "test@example.de",
              app_metadata: { is_test_account: true },
            }),
          ],
        },
        error: null,
      })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });

    const result = await listAllAccounts();

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: "normal-1", confirmed: true });
  });

  it("confirmed=false bei email_confirmed_at=null", async () => {
    requireAdminMock.mockResolvedValue(adminResult());
    listUsersMock
      .mockResolvedValueOnce({
        data: { users: [accountUser({ email_confirmed_at: null })] },
        error: null,
      })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });

    const result = await listAllAccounts();

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ confirmed: false });
  });
});

describe("deleteAccount", () => {
  beforeEach(() => {
    requireAdminMock.mockReset();
    deleteUserMock.mockReset();
    getUserByIdMock.mockReset().mockResolvedValue({ data: { user: { id: TARGET_ID } }, error: null });
    upsertMock.mockReset().mockResolvedValue({ error: null });
    fromMock.mockClear();
    removeImagesMock.mockReset();
    removeImagesMock.mockResolvedValue({});
    revalidatePathMock.mockClear();
  });

  it("wirft/redirectet, wenn kein Admin (gleicher Pfad fuer 'kein Admin' und 'nicht eingeloggt', siehe assertAdmin())", async () => {
    requireAdminMock.mockImplementation(rejectWithRedirect);

    await expect(deleteAccount(TARGET_ID)).rejects.toThrow(/NEXT_REDIRECT/);
    expect(deleteUserMock).not.toHaveBeenCalled();
    expect(getUserByIdMock).not.toHaveBeenCalled();
    expect(removeImagesMock).not.toHaveBeenCalled();
  });

  it("ruft auth.admin.deleteUser mit der uebergebenen ID auf", async () => {
    requireAdminMock.mockResolvedValue(adminResult());
    deleteUserMock.mockResolvedValueOnce({ error: null });

    await deleteAccount(TARGET_ID);

    expect(deleteUserMock).toHaveBeenCalledWith(TARGET_ID);
  });

  it("liefert Fehlertext bei Supabase-Fehler", async () => {
    requireAdminMock.mockResolvedValue(adminResult());
    deleteUserMock.mockResolvedValueOnce({ error: { message: "kaputt" } });

    const result = await deleteAccount(TARGET_ID);

    expect(result?.error).toBe("Kontolöschung konnte nicht bestätigt werden. Falls das Konto weiterhin besteht, bleibt die Upload-Sperre aktiv. Bitte prüfe den Kontostand und versuche es gegebenenfalls erneut.");
    expect(removeImagesMock).toHaveBeenCalledTimes(1);
  });

  it("verweigert das Loeschen des eigenen Admin-Kontos", async () => {
    requireAdminMock.mockResolvedValue(adminResult());

    const result = await deleteAccount(ADMIN_ID);

    expect(deleteUserMock).not.toHaveBeenCalled();
    expect(removeImagesMock).not.toHaveBeenCalled();
    expect(result?.error).toBeTruthy();
  });

  it("entfernt zuerst die Bilder, dann das Konto", async () => {
    requireAdminMock.mockResolvedValue(adminResult());
    deleteUserMock.mockResolvedValueOnce({ error: null });

    await deleteAccount(TARGET_ID);

    expect(removeImagesMock).toHaveBeenCalledTimes(2);
    expect(removeImagesMock).toHaveBeenCalledWith(serviceClient, TARGET_ID);
    expect(getUserByIdMock).toHaveBeenCalledWith(TARGET_ID);
    expect(fromMock).toHaveBeenCalledWith("account_deletion_pending");
    expect(upsertMock).toHaveBeenCalledWith({ user_id: TARGET_ID }, { onConflict: "user_id", ignoreDuplicates: true });
    expect(getUserByIdMock.mock.invocationCallOrder[0]).toBeLessThan(upsertMock.mock.invocationCallOrder[0]);
    expect(upsertMock.mock.invocationCallOrder[0]).toBeLessThan(removeImagesMock.mock.invocationCallOrder[0]);
    expect(removeImagesMock.mock.invocationCallOrder[0]).toBeLessThan(deleteUserMock.mock.invocationCallOrder[0]);
    expect(deleteUserMock.mock.invocationCallOrder[0]).toBeLessThan(removeImagesMock.mock.invocationCallOrder[1]);
  });

  it("loescht das Konto nicht, wenn das Entfernen der Bilder fehlschlaegt", async () => {
    requireAdminMock.mockResolvedValue(adminResult());
    removeImagesMock.mockResolvedValueOnce({
      error: "storage backend detail",
    });

    const result = await deleteAccount(TARGET_ID);

    expect(deleteUserMock).not.toHaveBeenCalled();
    expect(result).toEqual({ error: "Die Bilder konnten nicht vollständig entfernt werden. Die Upload-Sperre bleibt aktiv. Bitte versuche die Kontolöschung erneut." });
  });

  it.each(["", "/", "../other", "wrong", `${TARGET_ID}\n`, null, 123])("lehnt eine ungueltige Konto-ID ab: %s", async (id) => {
    requireAdminMock.mockResolvedValue(adminResult());
    const result = await deleteAccount(id as string);
    expect(result?.error).toBeTruthy();
    expect(getUserByIdMock).not.toHaveBeenCalled();
    expect(fromMock).not.toHaveBeenCalled();
    expect(removeImagesMock).not.toHaveBeenCalled();
    expect(deleteUserMock).not.toHaveBeenCalled();
  });

  it("blockiert das eigene Konto auch bei Grossschreibung der UUID", async () => {
    requireAdminMock.mockResolvedValue(adminResult());
    expect((await deleteAccount(ADMIN_ID.toUpperCase()))?.error).toBeTruthy();
    expect(getUserByIdMock).not.toHaveBeenCalled();
    expect(removeImagesMock).not.toHaveBeenCalled();
  });

  it.each([
    { data: { user: null }, error: null },
    { data: null, error: { message: "not found" } },
    { data: { user: { id: ADMIN_ID } }, error: null },
  ])("beruehrt Storage bei nicht bestaetigtem Zielkonto nicht", async (response) => {
    requireAdminMock.mockResolvedValue(adminResult());
    getUserByIdMock.mockResolvedValueOnce(response);
    expect((await deleteAccount(TARGET_ID))?.error).toBeTruthy();
    expect(fromMock).not.toHaveBeenCalled();
    expect(removeImagesMock).not.toHaveBeenCalled();
    expect(deleteUserMock).not.toHaveBeenCalled();
  });

  it("bricht ohne Upload-Sperre ab, etwa bei fehlender Migration", async () => {
    requireAdminMock.mockResolvedValue(adminResult());
    upsertMock.mockResolvedValueOnce({ error: { message: "missing table" } });
    expect((await deleteAccount(TARGET_ID))?.error).toBeTruthy();
    expect(removeImagesMock).not.toHaveBeenCalled();
    expect(deleteUserMock).not.toHaveBeenCalled();
  });

  it("meldet eine fehlgeschlagene Nachbereinigung nach Kontoloeschung", async () => {
    requireAdminMock.mockResolvedValue(adminResult());
    deleteUserMock.mockResolvedValueOnce({ error: null });
    removeImagesMock.mockResolvedValueOnce({}).mockResolvedValueOnce({ error: "kaputt" });
    const result = await deleteAccount(TARGET_ID);
    expect(result?.error).toContain("Konto gelöscht");
    expect(result?.error).toContain(TARGET_ID);
    expect(removeImagesMock).toHaveBeenCalledTimes(2);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});
