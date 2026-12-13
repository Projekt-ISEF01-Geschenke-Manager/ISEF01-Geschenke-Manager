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

const ERROR_TEXT = "Bilder konnten nicht gelöscht werden.";

function files(count: number, prefix = "f") {
  return Array.from({ length: count }, (_, i) => ({ name: `${prefix}${i}` }));
}

describe("removeUserGiftImages", () => {
  beforeEach(() => {
    listMock.mockReset();
    removeMock.mockReset();
    fromMock.mockReset();
    removeMock.mockResolvedValue({ data: [], error: null });
  });

  it("entfernt nichts und meldet keinen Fehler, wenn der Ordner leer ist", async () => {
    listMock.mockResolvedValueOnce({ data: [], error: null });

    const result = await removeUserGiftImages(client, "user-1");

    expect(result).toEqual({});
    expect(removeMock).not.toHaveBeenCalled();
  });

  it("entfernt alle Dateien mit Pfad userId/name aus dem Bucket gift-images", async () => {
    listMock
      .mockResolvedValueOnce({ data: [{ name: "a" }, { name: "b" }], error: null })
      .mockResolvedValueOnce({ data: [], error: null });

    const result = await removeUserGiftImages(client, "user-1");

    expect(result).toEqual({});
    expect(fromMock).toHaveBeenCalledWith("gift-images");
    expect(removeMock).toHaveBeenCalledTimes(1);
    expect(removeMock).toHaveBeenCalledWith(["user-1/a", "user-1/b"]);
  });

  it("liest alle Seiten bei mehr als 100 Dateien", async () => {
    listMock
      .mockResolvedValueOnce({ data: files(100, "a"), error: null })
      .mockResolvedValueOnce({ data: files(5, "b"), error: null })
      .mockResolvedValueOnce({ data: [], error: null });

    const result = await removeUserGiftImages(client, "user-1");

    expect(result).toEqual({});
    expect(listMock).toHaveBeenCalledTimes(3);
    for (const call of listMock.mock.calls) {
      expect(call).toEqual(["user-1", { limit: 100, offset: 0 }]);
    }
    const removed = removeMock.mock.calls.flatMap((call) => call[0] as string[]);
    expect(removed).toHaveLength(105);
  });

  it("gibt einen Fehler zurück, wenn list fehlschlägt", async () => {
    listMock.mockResolvedValueOnce({ data: null, error: { message: "x" } });

    const result = await removeUserGiftImages(client, "user-1");

    expect(result).toEqual({ error: ERROR_TEXT });
    expect(removeMock).not.toHaveBeenCalled();
  });

  it("gibt einen Fehler zurück, wenn remove fehlschlägt", async () => {
    listMock.mockResolvedValueOnce({ data: [{ name: "a" }], error: null });
    removeMock.mockResolvedValueOnce({ data: null, error: { message: "x" } });

    const result = await removeUserGiftImages(client, "user-1");

    expect(result).toEqual({ error: ERROR_TEXT });
  });
});
