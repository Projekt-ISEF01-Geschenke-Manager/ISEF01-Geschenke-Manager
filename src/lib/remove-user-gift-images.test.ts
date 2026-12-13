import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const listMock = vi.fn();
const removeMock = vi.fn();
const fromMock = vi.fn();

const client = {
  storage: {
    from: (bucket: string) => {
      fromMock(bucket);
      return { list: listMock, remove: removeMock };
    },
  },
} as unknown as SupabaseClient;

const { removeUserGiftImages } = await import("./remove-user-gift-images");

const TARGET_ID = "f0123456-789a-4bcd-8bef-0123456789ab";
const ERROR_TEXT = "Bilder konnten nicht gelöscht werden.";

function files(count: number, prefix = "f") {
  return Array.from({ length: count }, (_, i) => ({ name: `${prefix}${i}` }));
}

describe("removeUserGiftImages", () => {
  beforeEach(() => {
    listMock.mockReset();
    removeMock.mockReset();
    fromMock.mockReset();
    // Wie die echte API: liefert die tatsaechlich geloeschten Objekte zurueck.
    removeMock.mockImplementation(async (paths: string[]) => ({
      data: paths.map((name) => ({ name })),
      error: null,
    }));
  });

  it("entfernt nichts und meldet keinen Fehler, wenn der Ordner leer ist", async () => {
    listMock.mockResolvedValueOnce({ data: [], error: null });

    const result = await removeUserGiftImages(client, TARGET_ID);

    expect(result).toEqual({});
    expect(removeMock).not.toHaveBeenCalled();
  });

  it("entfernt alle Dateien mit Pfad userId/name aus dem Bucket gift-images", async () => {
    listMock
      .mockResolvedValueOnce({ data: [{ name: "a" }, { name: "b" }], error: null })
      .mockResolvedValueOnce({ data: [], error: null });

    const result = await removeUserGiftImages(client, TARGET_ID);

    expect(result).toEqual({});
    expect(fromMock).toHaveBeenCalledWith("gift-images");
    expect(removeMock).toHaveBeenCalledTimes(1);
    expect(removeMock).toHaveBeenCalledWith([`${TARGET_ID}/a`, `${TARGET_ID}/b`]);
  });

  it("liest alle Seiten bei mehr als 100 Dateien", async () => {
    listMock
      .mockResolvedValueOnce({ data: files(100, "a"), error: null })
      .mockResolvedValueOnce({ data: files(5, "b"), error: null })
      .mockResolvedValueOnce({ data: [], error: null });

    const result = await removeUserGiftImages(client, TARGET_ID);

    expect(result).toEqual({});
    expect(listMock).toHaveBeenCalledTimes(3);
    for (const call of listMock.mock.calls) {
      expect(call).toEqual([TARGET_ID, { limit: 100, offset: 0 }]);
    }
    const removed = removeMock.mock.calls.flatMap((call) => call[0] as string[]);
    expect(removed).toHaveLength(105);
  });

  it("gibt einen Fehler zurück, wenn list fehlschlägt", async () => {
    listMock.mockResolvedValueOnce({ data: null, error: { message: "x" } });

    const result = await removeUserGiftImages(client, TARGET_ID);

    expect(result).toEqual({ error: ERROR_TEXT });
    expect(removeMock).not.toHaveBeenCalled();
  });

  it("gibt einen Fehler zurück, wenn remove fehlschlägt", async () => {
    listMock.mockResolvedValueOnce({ data: [{ name: "a" }], error: null });
    removeMock.mockResolvedValueOnce({ data: null, error: { message: "x" } });

    const result = await removeUserGiftImages(client, TARGET_ID);

    expect(result).toEqual({ error: ERROR_TEXT });
  });

  it("entfernt auch Dateien in Unterordnern (Eintraege mit id null)", async () => {
    let userFolderEmpty = false;
    listMock.mockImplementation(async (prefix: string) => {
      if (prefix === TARGET_ID) {
        return { data: userFolderEmpty ? [] : [{ name: "x", id: null }], error: null };
      }
      if (prefix === `${TARGET_ID}/x`) {
        return { data: userFolderEmpty ? [] : [{ name: "y", id: "obj-1" }], error: null };
      }
      return { data: [], error: null };
    });
    removeMock.mockImplementation(async (paths: string[]) => {
      userFolderEmpty = true;
      return { data: paths.map((name) => ({ name })), error: null };
    });

    const result = await removeUserGiftImages(client, TARGET_ID);

    expect(result).toEqual({});
    expect(removeMock).toHaveBeenCalledWith([`${TARGET_ID}/x/y`]);
  });

  it("bricht mit Fehler ab, wenn remove weniger Objekte loescht als angefragt", async () => {
    listMock.mockResolvedValue({ data: [{ name: "a", id: "obj-1" }], error: null });
    removeMock.mockResolvedValue({ data: [], error: null });

    const result = await removeUserGiftImages(client, TARGET_ID);

    expect(result).toEqual({ error: ERROR_TEXT });
    expect(listMock.mock.calls.length).toBeLessThan(5);
  });

  it("bricht mit Fehler ab, wenn ein Ordnereintrag nie verschwindet", async () => {
    listMock.mockImplementation(async (prefix: string) =>
      prefix === TARGET_ID
        ? { data: [{ name: "x", id: null }], error: null }
        : { data: [], error: null },
    );

    const result = await removeUserGiftImages(client, TARGET_ID);

    expect(result).toEqual({ error: ERROR_TEXT });
    expect(listMock.mock.calls.length).toBeLessThan(500);
  });

  it.each(["", "/", "../other", "other/folder", `${TARGET_ID}\n`, null])("greift bei ungueltiger ID %s nicht auf Storage zu", async (id) => {
    expect(await removeUserGiftImages(client, id as string)).toEqual({ error: ERROR_TEXT });
    expect(fromMock).not.toHaveBeenCalled();
    expect(listMock).not.toHaveBeenCalled();
    expect(removeMock).not.toHaveBeenCalled();
  });

  it("normalisiert die Konto-ID", async () => {
    listMock.mockResolvedValueOnce({ data: [], error: null });
    expect(await removeUserGiftImages(client, TARGET_ID.toUpperCase())).toEqual({});
    expect(listMock).toHaveBeenCalledWith(TARGET_ID, { limit: 100, offset: 0 });
  });

  it.each(["..", ".", "other/file", "other\\file", ""])("lehnt ungueltige Pfadsegmente ab: %s", async (name) => {
    listMock.mockResolvedValueOnce({ data: [{ name, id: "obj" }], error: null });
    expect(await removeUserGiftImages(client, TARGET_ID)).toEqual({ error: ERROR_TEXT });
    expect(removeMock).not.toHaveBeenCalled();
  });

  it("behandelt eine leere API-Antwort ohne Daten nicht als Erfolg", async () => {
    listMock.mockResolvedValueOnce({ data: null, error: null });
    expect(await removeUserGiftImages(client, TARGET_ID)).toEqual({ error: ERROR_TEXT });
    expect(removeMock).not.toHaveBeenCalled();
  });
});
