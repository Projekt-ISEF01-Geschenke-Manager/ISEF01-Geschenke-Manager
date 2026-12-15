import { describe, it, expect, vi, beforeEach } from "vitest";

const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => revalidatePathMock(path),
}));

const checkAndRecordAttemptMock = vi.fn();
vi.mock("@/lib/rate-limit", () => ({
  checkAndRecordAttempt: (...args: unknown[]) =>
    checkAndRecordAttemptMock(...args),
  RATE_LIMIT_MESSAGE: "Zu viele Versuche. Bitte warte 15 Minuten und versuche es erneut.",
}));

const linkSelectMock = vi.fn();
const linkSingleMock = vi.fn();
const giftSelectMock = vi.fn();
const giftSingleMock = vi.fn();
const giftSelectEqMock = vi.fn();
const giftSelectInMock = vi.fn();
const giftUpdateMock = vi.fn();
const giftUpdateEqMock = vi.fn();
const giftUpdateInMock = vi.fn();
const giftUpdateResultMock = vi.fn();

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      if (table === "shared_links") {
        return {
          select: (columns: string) => {
            linkSelectMock(columns);
            return { eq: () => ({ single: linkSingleMock }) };
          },
        };
      }
      if (table === "gifts") {
        return {
          select: (columns: string) => {
            giftSelectMock(columns);
            const query = {
              eq: (column: string, value: unknown) => {
                giftSelectEqMock(column, value);
                return query;
              },
              in: (column: string, value: unknown) => {
                giftSelectInMock(column, value);
                return query;
              },
              single: giftSingleMock,
            };
            return query;
          },
          update: (values: unknown) => {
            giftUpdateMock(values);
            const query = {
              eq: (column: string, value: unknown) => {
                giftUpdateEqMock(column, value);
                return query;
              },
              in: (column: string, value: unknown) => {
                giftUpdateInMock(column, value);
                return query;
              },
              select: async () => {
                const resolved = await giftUpdateResultMock();
                return {
                  data: resolved?.error ? null : (resolved?.data ?? [{ id: "gift-1" }]),
                  error: resolved?.error ?? null,
                };
              },
            };
            return query;
          },
        };
      }
      throw new Error(`Unerwartete Tabelle in Test: ${table}`);
    },
  }),
}));

const { toggleGiftStatusViaSharedLink } = await import("./shared-gifts");

function formData(purchasedBy?: string) {
  const fd = new FormData();
  if (purchasedBy !== undefined) fd.set("purchasedBy", purchasedBy);
  return fd;
}

describe("toggleGiftStatusViaSharedLink", () => {
  beforeEach(() => {
    revalidatePathMock.mockClear();
    checkAndRecordAttemptMock.mockReset();
    checkAndRecordAttemptMock.mockResolvedValue({
      limited: false,
      attemptId: "attempt-1",
    });
    linkSelectMock.mockClear();
    linkSingleMock.mockReset();
    giftSelectMock.mockClear();
    giftSelectEqMock.mockClear();
    giftSelectInMock.mockClear();
    giftSingleMock.mockReset();
    giftUpdateMock.mockClear();
    giftUpdateEqMock.mockReset();
    giftUpdateInMock.mockReset();
    giftUpdateResultMock.mockReset();
  });

  it(
    "lehnt 'given' ab - das darf nur über die eingeloggte " +
      "convertGiftToGiven-Aktion gesetzt werden, nie über den öffentlichen Link (#26)",
    async () => {
      const result = await toggleGiftStatusViaSharedLink(
        "token-1",
        "gift-1",
        "given",
        undefined,
        formData(),
      );

      expect(result).toEqual({ error: "Ungültiger Status." });
      expect(checkAndRecordAttemptMock).not.toHaveBeenCalled();
    },
  );

  it("lehnt einen völlig unbekannten Status ab", async () => {
    const result = await toggleGiftStatusViaSharedLink(
      "token-1",
      "gift-1",
      // @ts-expect-error - absichtlich ein ungültiger Wert für den Test
      "unbekannt",
      undefined,
      formData(),
    );

    expect(result).toEqual({ error: "Ungültiger Status." });
    expect(checkAndRecordAttemptMock).not.toHaveBeenCalled();
  });

  it("lehnt einen zu langen Namen ab", async () => {
    const result = await toggleGiftStatusViaSharedLink(
      "token-1",
      "gift-1",
      "purchased",
      undefined,
      formData("x".repeat(81)),
    );

    expect(result?.error).toMatch(/höchstens 80 zeichen/i);
    expect(checkAndRecordAttemptMock).not.toHaveBeenCalled();
  });

  it("ist rate-limitiert nach zu vielen Versuchen für denselben Token", async () => {
    checkAndRecordAttemptMock.mockResolvedValue({
      limited: true,
      attemptId: null,
    });

    const result = await toggleGiftStatusViaSharedLink(
      "token-1",
      "gift-1",
      "purchased",
      undefined,
      formData(),
    );

    expect(result?.error).toMatch(/zu viele versuche/i);
    expect(checkAndRecordAttemptMock).toHaveBeenCalledWith(
      "shared-status-toggle",
      "token-1",
      { maxAttempts: 30 },
    );
    expect(linkSelectMock).not.toHaveBeenCalled();
  });

  it("gibt einen Fehler zurück, wenn der Link nicht (mehr) existiert", async () => {
    linkSingleMock.mockResolvedValue({ data: null, error: null });

    const result = await toggleGiftStatusViaSharedLink(
      "token-unbekannt",
      "gift-1",
      "purchased",
      undefined,
      formData(),
    );

    expect(result?.error).toMatch(/nicht mehr gültig/i);
    expect(giftUpdateMock).not.toHaveBeenCalled();
  });

  it("ändert nichts, wenn die nach Besitzer gefilterte Suche keine Idee liefert", async () => {
    linkSingleMock.mockResolvedValue({
      data: { user_id: "user-1", shared_link_people: [{ person_id: "person-1" }] },
    });
    giftSingleMock.mockResolvedValue({ data: null, error: null });

    const result = await toggleGiftStatusViaSharedLink("token-1", "gift-1", "purchased", undefined, formData());

    expect(giftSelectEqMock).toHaveBeenCalledWith("user_id", "user-1");
    expect(result?.error).toMatch(/gehört nicht zu diesem geteilten link/i);
    expect(giftUpdateMock).not.toHaveBeenCalled();
  });

  it("lehnt eine Idee ab, die nicht zu den über den Token freigegebenen Personen gehört", async () => {
    linkSingleMock.mockResolvedValue({
      data: { user_id: "user-1", shared_link_people: [{ person_id: "person-1" }] },
      error: null,
    });
    giftSingleMock.mockResolvedValue({
      data: { id: "gift-1", person_id: "person-fremd", status: "idea" },
      error: null,
    });

    const result = await toggleGiftStatusViaSharedLink(
      "token-1",
      "gift-1",
      "purchased",
      undefined,
      formData(),
    );

    expect(result?.error).toMatch(/gehört nicht zu diesem geteilten link/i);
    expect(giftUpdateMock).not.toHaveBeenCalled();
  });

  it("lehnt eine Idee mit Status 'given' ab, auch wenn die Person freigegeben ist", async () => {
    linkSingleMock.mockResolvedValue({
      data: { user_id: "user-1", shared_link_people: [{ person_id: "person-1" }] },
      error: null,
    });
    giftSingleMock.mockResolvedValue({
      data: { id: "gift-1", person_id: "person-1", status: "given" },
      error: null,
    });

    const result = await toggleGiftStatusViaSharedLink(
      "token-1",
      "gift-1",
      "idea",
      undefined,
      formData(),
    );

    expect(result?.error).toBeTruthy();
    expect(giftUpdateMock).not.toHaveBeenCalled();
  });

  it("meldet einen Fehler, wenn das Update keine Zeile trifft (z. B. zwischenzeitlich 'given')", async () => {
    linkSingleMock.mockResolvedValue({
      data: { user_id: "user-1", shared_link_people: [{ person_id: "person-1" }] },
      error: null,
    });
    giftSingleMock.mockResolvedValue({
      data: { id: "gift-1", person_id: "person-1", status: "purchased" },
      error: null,
    });
    giftUpdateResultMock.mockResolvedValue({ data: [], error: null });

    const result = await toggleGiftStatusViaSharedLink("token-1", "gift-1", "idea", undefined, formData());

    expect(result?.error).toBeTruthy();
    expect(result?.success).toBeUndefined();
    expect(giftUpdateInMock).toHaveBeenCalledWith("status", ["idea", "purchased"]);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("schaltet den Status um und speichert den (getrimmten) Namen, wenn als besorgt markiert wird", async () => {
    linkSingleMock.mockResolvedValue({
      data: { user_id: "user-1", shared_link_people: [{ person_id: "person-1" }] },
      error: null,
    });
    giftSingleMock.mockResolvedValue({
      data: { id: "gift-1", person_id: "person-1", status: "idea" },
      error: null,
    });
    giftUpdateResultMock.mockResolvedValue({ error: null });

    const result = await toggleGiftStatusViaSharedLink(
      "token-1",
      "gift-1",
      "purchased",
      undefined,
      formData("  Max  "),
    );

    expect(result).toEqual({ success: true });
    expect(giftUpdateMock).toHaveBeenCalledWith({
      status: "purchased",
      purchased_by: "Max",
    });
    expect(linkSelectMock).toHaveBeenCalledWith("user_id, shared_link_people(person_id)");
    expect(giftSelectEqMock).toHaveBeenCalledWith("id", "gift-1");
    expect(giftSelectEqMock).toHaveBeenCalledWith("user_id", "user-1");
    expect(giftSelectInMock).toHaveBeenCalledWith("person_id", ["person-1"]);
    expect(giftSelectInMock).toHaveBeenCalledWith("status", ["idea", "purchased"]);
    expect(giftUpdateEqMock).toHaveBeenCalledWith("id", "gift-1");
    expect(giftUpdateEqMock).toHaveBeenCalledWith("user_id", "user-1");
    expect(giftUpdateInMock).toHaveBeenCalledWith("person_id", ["person-1"]);
    expect(giftUpdateInMock).toHaveBeenCalledWith("status", ["idea", "purchased"]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/teilen/token-1");
  });

  it("speichert purchased_by als null, wenn kein Name angegeben wurde", async () => {
    linkSingleMock.mockResolvedValue({
      data: { user_id: "user-1", shared_link_people: [{ person_id: "person-1" }] },
      error: null,
    });
    giftSingleMock.mockResolvedValue({
      data: { id: "gift-1", person_id: "person-1", status: "idea" },
      error: null,
    });
    giftUpdateResultMock.mockResolvedValue({ error: null });

    await toggleGiftStatusViaSharedLink(
      "token-1",
      "gift-1",
      "purchased",
      undefined,
      formData(),
    );

    expect(giftUpdateMock).toHaveBeenCalledWith({
      status: "purchased",
      purchased_by: null,
    });
  });

  it("leert purchased_by wieder, wenn auf 'offen' zurückgesetzt wird - auch falls ein Name im Formular mitkommt", async () => {
    linkSingleMock.mockResolvedValue({
      data: { user_id: "user-1", shared_link_people: [{ person_id: "person-1" }] },
      error: null,
    });
    giftSingleMock.mockResolvedValue({
      data: { id: "gift-1", person_id: "person-1", status: "idea" },
      error: null,
    });
    giftUpdateResultMock.mockResolvedValue({ error: null });

    await toggleGiftStatusViaSharedLink(
      "token-1",
      "gift-1",
      "idea",
      undefined,
      formData("Max"),
    );

    expect(giftUpdateMock).toHaveBeenCalledWith({
      status: "idea",
      purchased_by: null,
    });
  });

  it("gibt einen Fehler zurück, wenn das Update fehlschlägt", async () => {
    linkSingleMock.mockResolvedValue({
      data: { user_id: "user-1", shared_link_people: [{ person_id: "person-1" }] },
      error: null,
    });
    giftSingleMock.mockResolvedValue({
      data: { id: "gift-1", person_id: "person-1", status: "idea" },
      error: null,
    });
    giftUpdateResultMock.mockResolvedValue({ error: { message: "db down" } });

    const result = await toggleGiftStatusViaSharedLink(
      "token-1",
      "gift-1",
      "purchased",
      undefined,
      formData(),
    );

    expect(result).toEqual({ error: "Der Status konnte nicht geändert werden." });
  });
});
