import { describe, it, expect, vi, beforeEach } from "vitest";

const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string, type?: string) => revalidatePathMock(path, type),
}));

const insertMock = vi.fn();
const updateMock = vi.fn();
const updatePastGiftMock = vi.fn();
const deleteMock = vi.fn();
const deletePastGiftMock = vi.fn();
const selectSingleMock = vi.fn();
const eqMockForUpdate = vi.fn((...args: unknown[]) => updateMock(...args));
const eqMockForDelete = vi.fn((...args: unknown[]) => deleteMock(...args));
const getUserMock = vi.fn();
const uploadStorageMock = vi.fn();
const removeStorageMock = vi.fn();
const getPublicUrlMock = vi.fn();
const fetchLinkPreviewMock = vi.fn();

vi.mock("@/lib/link-preview", () => ({
  fetchLinkPreview: (link: string) => fetchLinkPreviewMock(link),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: getUserMock },
    from: (table: string) => ({
      insert: (values: unknown) => insertMock(table, values),
      select: (columns: string) => ({
        eq: (column: string, value: unknown) => ({
          single: () => selectSingleMock(table, columns, column, value),
        }),
      }),
      update: (values: unknown) => ({
        // Direkt per await (updateGift/setGiftStatus) oder mit zweitem Filter
        // und .select() verkettet (updatePastGift) - deshalb erst beim
        // Aufloesen den passenden Mock aufrufen.
        eq: (column: string, value: unknown) => ({
          then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
            Promise.resolve(eqMockForUpdate(table, values, column, value)).then(resolve, reject),
          eq: (column2: string, value2: unknown) => ({
            select: () =>
              updatePastGiftMock(table, values, { [column]: value, [column2]: value2 }),
          }),
        }),
      }),
      delete: () => ({
        eq: (column: string, value: unknown) => ({
          then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
            Promise.resolve(eqMockForDelete(table, column, value)).then(resolve, reject),
          eq: (column2: string, value2: unknown) => ({
            eq: (column3: string, value3: unknown) => ({
              select: (columns: string) =>
                deletePastGiftMock(table, { [column]: value, [column2]: value2, [column3]: value3 }, columns),
            }),
          }),
        }),
      }),
    }),
    storage: {
      from: (bucket: string) => ({
        upload: (path: string, file: unknown, opts: unknown) =>
          uploadStorageMock(bucket, path, file, opts),
        remove: (paths: string[]) => removeStorageMock(bucket, paths),
        getPublicUrl: (path: string) => getPublicUrlMock(bucket, path),
      }),
    },
  }),
}));

const {
  createGift,
  updateGift,
  setGiftStatus,
  deleteGift,
  addPastGift,
  updatePastGift,
  deletePastGift,
} = await import("./gifts");

function formData(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

const validFields = {
  personId: "person-1",
  title: "Kräutergarten-Set",
  link: "https://shop-beispiel.de/kraeutergarten",
  occasionId: "occasion-1",
};

describe("createGift", () => {
  beforeEach(() => {
    revalidatePathMock.mockClear();
    insertMock.mockReset();
    getUserMock.mockReset();
    getUserMock.mockResolvedValue({ data: { user: { id: "user-1" } } });
    fetchLinkPreviewMock.mockReset().mockResolvedValue(null);
  });

  it("lehnt eine fehlende Person ab", async () => {
    const result = await createGift(undefined, formData({ ...validFields, personId: "" }));
    expect(result?.error).toBe("Bitte wähle aus, für wen die Idee ist.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("lehnt einen fehlenden Titel ab", async () => {
    const result = await createGift(undefined, formData({ ...validFields, title: "" }));
    expect(result?.error).toBe("Bitte gib einen Titel für die Idee ein.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("lehnt einen unsicheren Link ab (z. B. javascript:)", async () => {
    const result = await createGift(
      undefined,
      formData({ ...validFields, link: "javascript:alert(1)" }),
    );
    expect(result?.error).toBe(
      "Bitte gib einen gültigen Link an (beginnend mit http:// oder https://).",
    );
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("erlaubt eine Idee nur mit Person und Titel (A8: höchstens 2 Pflichtfelder)", async () => {
    insertMock.mockResolvedValue({ error: null });
    const result = await createGift(
      undefined,
      formData({ personId: "person-1", title: "Gutschein", link: "", occasionId: "" }),
    );
    expect(result).toEqual({ success: true });
    expect(insertMock).toHaveBeenCalledWith(
      "gifts",
      expect.objectContaining({ link: null, occasion_id: null }),
    );
  });

  it("legt die Idee für die eingeloggte Nutzer:in an und gibt einen vom Ausgangszustand unterscheidbaren Erfolg zurück", async () => {
    insertMock.mockResolvedValue({ error: null });
    const result = await createGift(undefined, formData(validFields));

    expect(result).toEqual({ success: true });
    expect(insertMock).toHaveBeenCalledWith("gifts", {
      user_id: "user-1",
      person_id: "person-1",
      occasion_id: "occasion-1",
      title: "Kräutergarten-Set",
      link: "https://shop-beispiel.de/kraeutergarten",
      link_preview_url: null,
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("gibt einen Fehler zurück, wenn niemand eingeloggt ist", async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });
    const result = await createGift(undefined, formData(validFields));
    expect(result?.error).toBe("Bitte melde dich erneut an.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("gibt einen Supabase-Fehler weiter, statt die Übersicht zu aktualisieren", async () => {
    insertMock.mockResolvedValue({ error: { message: "db down" } });
    const result = await createGift(undefined, formData(validFields));
    expect(result?.error).toBe("Die Idee konnte nicht gespeichert werden.");
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("ermittelt eine Link-Vorschau beim Anlegen, wenn ein Link angegeben ist", async () => {
    insertMock.mockResolvedValue({ error: null });
    fetchLinkPreviewMock.mockResolvedValue("https://cdn.example/bild.png");

    await createGift(undefined, formData(validFields));

    expect(fetchLinkPreviewMock).toHaveBeenCalledWith(validFields.link);
    expect(insertMock).toHaveBeenCalledWith(
      "gifts",
      expect.objectContaining({ link_preview_url: "https://cdn.example/bild.png" }),
    );
  });

  it("speichert link_preview_url als null, wenn kein Link angegeben ist", async () => {
    insertMock.mockResolvedValue({ error: null });

    await createGift(
      undefined,
      formData({ personId: "person-1", title: "Gutschein", link: "", occasionId: "" }),
    );

    expect(fetchLinkPreviewMock).not.toHaveBeenCalled();
    expect(insertMock).toHaveBeenCalledWith(
      "gifts",
      expect.objectContaining({ link_preview_url: null }),
    );
  });

  it("speichert link_preview_url als null, wenn keine Vorschau ermittelt werden konnte", async () => {
    insertMock.mockResolvedValue({ error: null });
    fetchLinkPreviewMock.mockResolvedValue(null);

    const result = await createGift(undefined, formData(validFields));

    expect(result).toEqual({ success: true });
    expect(insertMock).toHaveBeenCalledWith(
      "gifts",
      expect.objectContaining({ link_preview_url: null }),
    );
  });
});

function makeImageFile(bytes: number, type = "image/png", name = "bild.png") {
  return new File([new Uint8Array(bytes)], name, { type });
}

function formDataWithImage(fields: Record<string, string>, image: File) {
  const fd = formData(fields);
  fd.set("image", image);
  return fd;
}

describe("updateGift", () => {
  beforeEach(() => {
    revalidatePathMock.mockClear();
    updateMock.mockReset();
    getUserMock.mockReset().mockResolvedValue({ data: { user: { id: "user-1" } } });
    uploadStorageMock.mockReset().mockResolvedValue({ data: {}, error: null });
    getPublicUrlMock.mockReset().mockReturnValue({
      data: {
        publicUrl: "https://example.supabase.co/storage/v1/object/public/gift-images/user-1/gift-1",
      },
    });
    selectSingleMock.mockReset().mockResolvedValue({
      data: { link: validFields.link, link_preview_url: "https://cdn.example/vorhanden.png" },
      error: null,
    });
    fetchLinkPreviewMock.mockReset().mockResolvedValue(null);
  });

  it("lehnt einen fehlenden Titel ab, ohne die Datenbank anzufassen", async () => {
    const result = await updateGift(
      "gift-1",
      undefined,
      formData({ ...validFields, title: "" }),
    );
    expect(result?.error).toBe("Bitte gib einen Titel für die Idee ein.");
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("lehnt einen unsicheren Link ab (z. B. javascript:)", async () => {
    const result = await updateGift(
      "gift-1",
      undefined,
      formData({ ...validFields, link: "javascript:alert(1)" }),
    );
    expect(result?.error).toBe(
      "Bitte gib einen gültigen Link an (beginnend mit http:// oder https://).",
    );
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("aktualisiert Titel, Link und Anlass der bestehenden Idee", async () => {
    updateMock.mockResolvedValue({ error: null });
    const result = await updateGift("gift-1", undefined, formData(validFields));

    expect(result).toEqual({ success: true });
    expect(updateMock).toHaveBeenCalledWith(
      "gifts",
      {
        title: "Kräutergarten-Set",
        link: "https://shop-beispiel.de/kraeutergarten",
        occasion_id: "occasion-1",
      },
      "id",
      "gift-1",
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("erlaubt das Entfernen von Link und Anlass (nur Titel bleibt Pflicht)", async () => {
    updateMock.mockResolvedValue({ error: null });
    const result = await updateGift(
      "gift-1",
      undefined,
      formData({ personId: "person-1", title: "Gutschein", link: "", occasionId: "" }),
    );
    expect(result).toEqual({ success: true });
    expect(updateMock).toHaveBeenCalledWith(
      "gifts",
      { title: "Gutschein", link: null, occasion_id: null, link_preview_url: null },
      "id",
      "gift-1",
    );
  });

  it("ermittelt die Link-Vorschau neu, wenn sich der Link ändert", async () => {
    updateMock.mockResolvedValue({ error: null });
    selectSingleMock.mockResolvedValue({ data: { link: "https://alt-beispiel.de/" }, error: null });
    fetchLinkPreviewMock.mockResolvedValue("https://cdn.example/neu.png");

    await updateGift("gift-1", undefined, formData(validFields));

    expect(fetchLinkPreviewMock).toHaveBeenCalledWith(validFields.link);
    expect(updateMock).toHaveBeenCalledWith(
      "gifts",
      expect.objectContaining({ link_preview_url: "https://cdn.example/neu.png" }),
      "id",
      "gift-1",
    );
  });

  it("lässt die Link-Vorschau unverändert, wenn sich der Link nicht ändert", async () => {
    updateMock.mockResolvedValue({ error: null });
    // selectSingleMock-Default aus beforeEach entspricht bereits validFields.link

    await updateGift("gift-1", undefined, formData(validFields));

    expect(fetchLinkPreviewMock).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenCalledWith(
      "gifts",
      { title: "Kräutergarten-Set", link: validFields.link, occasion_id: "occasion-1" },
      "id",
      "gift-1",
    );
  });

  it("ermittelt die Link-Vorschau nachträglich, wenn sie trotz unverändertem Link noch fehlt", async () => {
    updateMock.mockResolvedValue({ error: null });
    selectSingleMock.mockResolvedValue({
      data: { link: validFields.link, link_preview_url: null },
      error: null,
    });
    fetchLinkPreviewMock.mockResolvedValue("https://cdn.example/nachgeholt.png");

    await updateGift("gift-1", undefined, formData(validFields));

    expect(fetchLinkPreviewMock).toHaveBeenCalledWith(validFields.link);
    expect(updateMock).toHaveBeenCalledWith(
      "gifts",
      expect.objectContaining({ link_preview_url: "https://cdn.example/nachgeholt.png" }),
      "id",
      "gift-1",
    );
  });

  it("ruft keine Link-Vorschau ab und ändert nichts, wenn niemand eingeloggt ist", async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });
    selectSingleMock.mockResolvedValue({ data: { link: "https://alt-beispiel.de/" }, error: null });

    const result = await updateGift("gift-1", undefined, formData(validFields));

    expect(result?.error).toBe("Bitte melde dich erneut an.");
    expect(fetchLinkPreviewMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("löscht die gespeicherte Link-Vorschau, wenn der Link entfernt wird", async () => {
    updateMock.mockResolvedValue({ error: null });
    selectSingleMock.mockResolvedValue({ data: { link: validFields.link }, error: null });

    await updateGift(
      "gift-1",
      undefined,
      formData({ personId: "person-1", title: "Gutschein", link: "", occasionId: "" }),
    );

    expect(fetchLinkPreviewMock).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenCalledWith(
      "gifts",
      { title: "Gutschein", link: null, occasion_id: null, link_preview_url: null },
      "id",
      "gift-1",
    );
  });

  it("gibt einen Supabase-Fehler weiter, statt die Übersicht zu aktualisieren", async () => {
    updateMock.mockResolvedValue({ error: { message: "db down" } });
    const result = await updateGift("gift-1", undefined, formData(validFields));
    expect(result?.error).toBe("Die Idee konnte nicht gespeichert werden.");
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("lehnt einen falschen Dateityp ab, ohne hochzuladen", async () => {
    const result = await updateGift(
      "gift-1",
      undefined,
      formDataWithImage(validFields, makeImageFile(10, "text/plain", "datei.txt")),
    );
    expect(result?.error).toBe(
      "Bitte lade ein Bild im Format JPEG, PNG, WebP oder GIF hoch.",
    );
    expect(uploadStorageMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("lehnt ein zu großes Bild ab (> 4 MB), ohne hochzuladen", async () => {
    const result = await updateGift(
      "gift-1",
      undefined,
      formDataWithImage(validFields, makeImageFile(4 * 1024 * 1024 + 1)),
    );
    expect(result?.error).toBe("Das Bild darf höchstens 4 MB groß sein.");
    expect(uploadStorageMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("laedt ein gültiges Bild hoch und speichert die öffentliche URL", async () => {
    updateMock.mockResolvedValue({ error: null });
    const image = makeImageFile(1024, "image/jpeg");
    const result = await updateGift("gift-1", undefined, formDataWithImage(validFields, image));

    expect(result).toEqual({ success: true });
    expect(uploadStorageMock).toHaveBeenCalledWith(
      "gift-images",
      "user-1/gift-1",
      image,
      { contentType: "image/jpeg", upsert: true },
    );
    expect(updateMock).toHaveBeenCalledWith(
      "gifts",
      expect.objectContaining({
        image_url: expect.stringMatching(
          /^https:\/\/example\.supabase\.co\/storage\/v1\/object\/public\/gift-images\/user-1\/gift-1\?v=[0-9a-f-]+$/,
        ),
      }),
      "id",
      "gift-1",
    );
  });

  it("haengt einen Cache-Buster an die Bild-URL an, damit ein ersetztes Bild nicht veraltet aus dem Cache kommt", async () => {
    updateMock.mockResolvedValue({ error: null });

    await updateGift("gift-1", undefined, formDataWithImage(validFields, makeImageFile(1024, "image/jpeg")));
    const firstUrl = (updateMock.mock.calls[0][1] as { image_url: string }).image_url;

    updateMock.mockClear();
    await updateGift("gift-1", undefined, formDataWithImage(validFields, makeImageFile(2048, "image/jpeg")));
    const secondUrl = (updateMock.mock.calls[0][1] as { image_url: string }).image_url;

    expect(firstUrl).not.toBe(secondUrl);
    expect(secondUrl.split("?")[0]).toBe(firstUrl.split("?")[0]);
  });

  it("lässt image_url unverändert, wenn kein neues Bild ausgewählt wurde (leeres File-Input)", async () => {
    updateMock.mockResolvedValue({ error: null });
    const result = await updateGift(
      "gift-1",
      undefined,
      formDataWithImage(validFields, makeImageFile(0)),
    );

    expect(result).toEqual({ success: true });
    expect(uploadStorageMock).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenCalledWith(
      "gifts",
      { title: "Kräutergarten-Set", link: "https://shop-beispiel.de/kraeutergarten", occasion_id: "occasion-1" },
      "id",
      "gift-1",
    );
  });

  it("gibt einen Fehler zurück, wenn der Upload fehlschlägt", async () => {
    uploadStorageMock.mockResolvedValue({ data: null, error: { message: "upload failed" } });
    const result = await updateGift(
      "gift-1",
      undefined,
      formDataWithImage(validFields, makeImageFile(1024, "image/jpeg")),
    );
    expect(result?.error).toBe("Das Bild konnte nicht hochgeladen werden.");
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("gibt einen Fehler zurück, wenn niemand eingeloggt ist und ein Bild hochgeladen werden soll", async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });
    const result = await updateGift(
      "gift-1",
      undefined,
      formDataWithImage(validFields, makeImageFile(1024, "image/jpeg")),
    );
    expect(result?.error).toBe("Bitte melde dich erneut an.");
    expect(uploadStorageMock).not.toHaveBeenCalled();
  });
});

describe("setGiftStatus", () => {
  beforeEach(() => {
    revalidatePathMock.mockClear();
    updateMock.mockReset();
  });

  it("setzt den Status auf 'purchased'", async () => {
    updateMock.mockResolvedValue({ error: null });
    await setGiftStatus("gift-1", "purchased");
    expect(updateMock).toHaveBeenCalledWith(
      "gifts",
      { status: "purchased" },
      "id",
      "gift-1",
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("leert beim Zurücksetzen auf 'idea' auch purchased_by (#267)", async () => {
    updateMock.mockResolvedValue({ error: null });
    await setGiftStatus("gift-1", "idea");
    expect(updateMock).toHaveBeenCalledWith(
      "gifts",
      { status: "idea", purchased_by: null },
      "id",
      "gift-1",
    );
  });

  it("lehnt einen ungültigen Status ab, ohne die Datenbank anzufassen", async () => {
    await expect(
      // @ts-expect-error -- bewusst ungültiger Wert für den Test. "given"
      // zaehlt seit #21/#26 als gueltiger Status (Fruehere Geschenke),
      // deshalb hier ein Wert, der nie gueltig ist.
      setGiftStatus("gift-1", "unbekannt"),
    ).rejects.toThrow("Ungültiger Status");
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("wirft bei einem Supabase-Fehler", async () => {
    updateMock.mockResolvedValue({ error: { message: "db down" } });
    await expect(setGiftStatus("gift-1", "idea")).rejects.toThrow("db down");
  });
});

describe("deleteGift", () => {
  beforeEach(() => {
    getUserMock.mockReset().mockResolvedValue({ data: { user: { id: "user-1" } } });
    removeStorageMock.mockReset().mockResolvedValue({ data: {}, error: null });
  });

  it("löscht über die id und aktualisiert die Übersicht", async () => {
    revalidatePathMock.mockClear();
    deleteMock.mockReset().mockResolvedValue({ error: null });

    const result = await deleteGift("gift-1");

    expect(result).toEqual({ success: true });
    expect(deleteMock).toHaveBeenCalledWith("gifts", "id", "gift-1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("gibt einen Fehler zurück und aktualisiert die Übersicht NICHT, wenn das Löschen fehlschlägt", async () => {
    revalidatePathMock.mockClear();
    deleteMock.mockReset().mockResolvedValue({ error: { message: "db down" } });

    const result = await deleteGift("gift-1");

    expect(result).toEqual({ error: "Die Idee konnte nicht gelöscht werden." });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("löscht die zugehörige Bild-Datei aus dem Storage mit", async () => {
    revalidatePathMock.mockClear();
    deleteMock.mockReset().mockResolvedValue({ error: null });

    await deleteGift("gift-1");

    expect(removeStorageMock).toHaveBeenCalledWith("gift-images", ["user-1/gift-1"]);
  });

  it("löscht die Idee trotzdem, wenn das Entfernen des Bildes fehlschlägt", async () => {
    revalidatePathMock.mockClear();
    deleteMock.mockReset().mockResolvedValue({ error: null });
    removeStorageMock.mockResolvedValue({ data: null, error: { message: "not found" } });

    const result = await deleteGift("gift-1");

    expect(result).toEqual({ success: true });
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });
});

describe("addPastGift", () => {
  beforeEach(() => {
    revalidatePathMock.mockClear();
    insertMock.mockReset();
    getUserMock.mockReset();
    getUserMock.mockResolvedValue({ data: { user: { id: "user-1" } } });
  });

  const validPastGiftFields = {
    title: "Kräutergarten-Set",
    occasionId: "occasion-1",
    giftDate: "2025-12-24",
    description: "Hat sich sehr gefreut.",
  };

  it("lehnt einen fehlenden Titel ab", async () => {
    const result = await addPastGift(
      "person-1",
      undefined,
      formData({ ...validPastGiftFields, title: "" }),
    );
    expect(result?.error).toBe("Bitte gib einen Titel für das Geschenk ein.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("lehnt ein fehlendes Datum ab", async () => {
    const result = await addPastGift(
      "person-1",
      undefined,
      formData({ ...validPastGiftFields, giftDate: "" }),
    );
    expect(result?.error).toBe("Bitte gib ein Datum an.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("lehnt ein ungültiges Datum ab, ohne die Datenbank anzufassen", async () => {
    const result = await addPastGift(
      "person-1",
      undefined,
      formData({ ...validPastGiftFields, giftDate: "2025-02-30" }),
    );
    expect(result?.error).toBe("Bitte gib ein gültiges Datum an.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("legt das Geschenk direkt mit status 'given' an, für die übergebene Person", async () => {
    insertMock.mockResolvedValue({ error: null });

    const result = await addPastGift(
      "person-1",
      undefined,
      formData(validPastGiftFields),
    );

    expect(result).toEqual({ success: true });
    expect(insertMock).toHaveBeenCalledWith("gifts", {
      user_id: "user-1",
      person_id: "person-1",
      occasion_id: "occasion-1",
      title: "Kräutergarten-Set",
      status: "given",
      gift_date: "2025-12-24",
      description: "Hat sich sehr gefreut.",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("erlaubt ein Geschenk ohne Anlass und ohne Beschreibung", async () => {
    insertMock.mockResolvedValue({ error: null });

    const result = await addPastGift(
      "person-1",
      undefined,
      formData({
        title: "Gutschein",
        occasionId: "",
        giftDate: "2025-12-24",
        description: "",
      }),
    );

    expect(result).toEqual({ success: true });
    expect(insertMock).toHaveBeenCalledWith(
      "gifts",
      expect.objectContaining({ occasion_id: null, description: null }),
    );
  });

  it("gibt einen Fehler zurück, wenn niemand eingeloggt ist", async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });

    const result = await addPastGift(
      "person-1",
      undefined,
      formData(validPastGiftFields),
    );

    expect(result?.error).toBe("Bitte melde dich erneut an.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("gibt einen Fehler zurück, wenn das Anlegen fehlschlägt", async () => {
    insertMock.mockResolvedValue({ error: { message: "db down" } });

    const result = await addPastGift(
      "person-1",
      undefined,
      formData(validPastGiftFields),
    );

    expect(result?.error).toBe("Das frühere Geschenk konnte nicht gespeichert werden.");
  });
});

describe("updatePastGift", () => {
  beforeEach(() => {
    revalidatePathMock.mockClear();
    updatePastGiftMock.mockReset().mockResolvedValue({ data: [{ id: "gift-1" }], error: null });
    getUserMock.mockReset().mockResolvedValue({ data: { user: { id: "user-1" } } });
  });

  const fields = {
    title: "Kräutergarten-Set",
    occasionId: "occasion-1",
    giftDate: "2025-12-24",
    description: "Hat sich sehr gefreut.",
  };

  it("speichert die Felder nur bei einem Eintrag im Verlauf und lässt den Status unangetastet", async () => {
    const result = await updatePastGift("gift-1", undefined, formData(fields));

    expect(result).toEqual({ success: true });
    // Exakter Vergleich: kein status, person_id oder user_id im Update.
    expect(updatePastGiftMock).toHaveBeenCalledWith(
      "gifts",
      {
        title: "Kräutergarten-Set",
        occasion_id: "occasion-1",
        gift_date: "2025-12-24",
        description: "Hat sich sehr gefreut.",
      },
      { id: "gift-1", status: "given" },
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("erlaubt das Entfernen von Anlass und Notiz", async () => {
    await updatePastGift(
      "gift-1",
      undefined,
      formData({ ...fields, occasionId: "", description: "" }),
    );

    expect(updatePastGiftMock).toHaveBeenCalledWith(
      "gifts",
      expect.objectContaining({ occasion_id: null, description: null }),
      expect.anything(),
    );
  });

  it.each([
    ["fehlenden Titel", { title: "  " }, "Bitte gib einen Titel für das Geschenk ein."],
    ["fehlendes Datum", { giftDate: "" }, "Bitte gib ein Datum an."],
    ["unmögliches Datum", { giftDate: "2025-02-30" }, "Bitte gib ein gültiges Datum an."],
    ["falsches Datumsformat", { giftDate: "24.12.2025" }, "Bitte gib ein gültiges Datum an."],
  ])("lehnt %s ab und behält die Eingaben", async (_name, override, message) => {
    const result = await updatePastGift("gift-1", undefined, formData({ ...fields, ...override }));

    expect(result?.error).toBe(message);
    expect(result?.values?.description).toBe("Hat sich sehr gefreut.");
    expect(updatePastGiftMock).not.toHaveBeenCalled();
  });

  it("gibt einen Fehler zurück, wenn niemand eingeloggt ist", async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });

    const result = await updatePastGift("gift-1", undefined, formData(fields));

    expect(result?.error).toBe("Bitte melde dich erneut an.");
    expect(updatePastGiftMock).not.toHaveBeenCalled();
  });

  it("meldet einen Fehler, wenn keine Zeile getroffen wurde (fremdes oder gelöschtes Geschenk)", async () => {
    updatePastGiftMock.mockResolvedValue({ data: [], error: null });

    const result = await updatePastGift("fremdes-geschenk", undefined, formData(fields));

    expect(result?.error).toBe("Das frühere Geschenk wurde nicht gefunden.");
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("gibt bei einem Datenbankfehler eine verständliche Meldung zurück", async () => {
    updatePastGiftMock.mockResolvedValue({ data: null, error: { message: "db down" } });

    const result = await updatePastGift("gift-1", undefined, formData(fields));

    expect(result?.error).toBe("Das frühere Geschenk konnte nicht gespeichert werden.");
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

describe("deletePastGift", () => {
  beforeEach(() => {
    revalidatePathMock.mockClear();
    deletePastGiftMock.mockReset().mockResolvedValue({ data: [{ id: "gift-1" }], error: null });
    getUserMock.mockReset().mockResolvedValue({ data: { user: { id: "user-1" } } });
    removeStorageMock.mockReset().mockResolvedValue({ data: {}, error: null });
  });

  it("löscht nur das eigene Geschenk im Verlauf samt Bild und aktualisiert die Ansicht", async () => {
    const result = await deletePastGift("gift-1");

    expect(result).toEqual({ success: true });
    expect(deletePastGiftMock).toHaveBeenCalledWith(
      "gifts",
      { id: "gift-1", user_id: "user-1", status: "given" },
      "id",
    );
    expect(removeStorageMock).toHaveBeenCalledWith("gift-images", ["user-1/gift-1"]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("meldet fehlende Berechtigung vor der Löschung", async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });

    expect(await deletePastGift("gift-1")).toEqual({ error: "Bitte melde dich erneut an." });
    expect(deletePastGiftMock).not.toHaveBeenCalled();
    expect(removeStorageMock).not.toHaveBeenCalled();
  });

  it("meldet kein getroffenes Geschenk statt falschem Erfolg", async () => {
    deletePastGiftMock.mockResolvedValue({ data: [], error: null });

    expect(await deletePastGift("gift-1")).toEqual({
      error: "Das frühere Geschenk wurde nicht gefunden.",
    });
    expect(removeStorageMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("spricht im Fehlerfall vom früheren Geschenk statt von einer Idee", async () => {
    deletePastGiftMock.mockResolvedValue({ data: null, error: { message: "db down" } });

    const result = await deletePastGift("gift-1");

    expect(result).toEqual({ error: "Das frühere Geschenk konnte nicht gelöscht werden." });
    expect(removeStorageMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("behält die erfolgreiche Löschung bei, wenn die Bildbereinigung fehlschlägt", async () => {
    removeStorageMock.mockResolvedValue({ data: null, error: { message: "Storage down" } });

    expect(await deletePastGift("gift-1")).toEqual({ success: true });
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
  });
});
