import { describe, it, expect, vi, beforeEach } from "vitest";

const checkAndRecordAttemptMock = vi.fn();
vi.mock("@/lib/rate-limit", () => ({
  checkAndRecordAttempt: (...args: unknown[]) =>
    checkAndRecordAttemptMock(...args),
  RATE_LIMIT_MESSAGE:
    "Zu viele Versuche. Bitte warte 15 Minuten und versuche es erneut.",
}));

const cookieSetMock = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: cookieSetMock }),
}));

// Mocks fuer "wichtel_groups"
const groupSelectMock = vi.fn();
const groupSingleMock = vi.fn();

// Mocks fuer "wichtel_participants" - select (Liste ohne .single(), fuer
// getGroupForJoin, bzw. mit .single(), fuer die Zugehoerigkeitspruefung in
// claimParticipant) und update (atomarer Claim-Versuch).
const participantsSelectMock = vi.fn();
const participantsListResultMock = vi.fn();
const participantsSingleResultMock = vi.fn();

const participantsUpdateMock = vi.fn();
const participantsUpdateEqIdMock = vi.fn();
const participantsUpdateEqGroupMock = vi.fn();
const participantsUpdateIsMock = vi.fn();
const participantsUpdateSelectMock = vi.fn();
const participantsUpdateSingleMock = vi.fn();

function participantsEqChain() {
  const chain: {
    single: () => Promise<unknown>;
    then: (
      resolve: (value: unknown) => unknown,
      reject: (reason: unknown) => unknown,
    ) => Promise<unknown>;
  } = {
    single: () => Promise.resolve(participantsSingleResultMock()),
    then: (resolve, reject) =>
      Promise.resolve(participantsListResultMock()).then(resolve, reject),
  };
  return chain;
}

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      if (table === "wichtel_groups") {
        return {
          select: (columns: string) => {
            groupSelectMock(columns);
            return { eq: () => ({ single: groupSingleMock }) };
          },
        };
      }
      if (table === "wichtel_participants") {
        return {
          select: (columns: string) => {
            participantsSelectMock(columns);
            return { eq: () => participantsEqChain() };
          },
          update: (values: unknown) => {
            participantsUpdateMock(values);
            return {
              eq: (column: string, value: unknown) => {
                participantsUpdateEqIdMock(column, value);
                return {
                  eq: (column2: string, value2: unknown) => {
                    participantsUpdateEqGroupMock(column2, value2);
                    return {
                      is: (column3: string, value3: unknown) => {
                        participantsUpdateIsMock(column3, value3);
                        return {
                          select: (cols: string) => {
                            participantsUpdateSelectMock(cols);
                            return { single: participantsUpdateSingleMock };
                          },
                        };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }
      throw new Error(`Unerwartete Tabelle in Test: ${table}`);
    },
  }),
}));

const { getGroupForJoin, claimParticipant } = await import(
  "./wichteln-public"
);

describe("getGroupForJoin", () => {
  beforeEach(() => {
    groupSelectMock.mockClear();
    groupSingleMock.mockReset();
    participantsSelectMock.mockClear();
    participantsListResultMock.mockReset();
  });

  it("gibt null zurück für einen unbekannten Token", async () => {
    groupSingleMock.mockResolvedValue({ data: null, error: null });

    const result = await getGroupForJoin("token-unbekannt");

    expect(result).toBeNull();
  });

  it("liefert alle Teilnehmer mit claimed = (claim_token !== null)", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1", name: "Büro-Wichteln" },
      error: null,
    });
    participantsListResultMock.mockResolvedValue({
      data: [
        { id: "p-1", name: "Anna", claim_token: "secret-token-abc" },
        { id: "p-2", name: "Ben", claim_token: null },
      ],
      error: null,
    });

    const result = await getGroupForJoin("token-1");

    expect(result).toEqual({
      groupId: "group-1",
      groupName: "Büro-Wichteln",
      participants: [
        { id: "p-1", name: "Anna", claimed: true },
        { id: "p-2", name: "Ben", claimed: false },
      ],
    });
    // claim_token selbst darf nie zurückgegeben werden.
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("secret-token-abc");
  });
});

describe("claimParticipant", () => {
  beforeEach(() => {
    checkAndRecordAttemptMock.mockReset();
    checkAndRecordAttemptMock.mockResolvedValue({
      limited: false,
      attemptId: "attempt-1",
    });
    cookieSetMock.mockClear();
    groupSelectMock.mockClear();
    groupSingleMock.mockReset();
    participantsSelectMock.mockClear();
    participantsSingleResultMock.mockReset();
    participantsUpdateMock.mockClear();
    participantsUpdateEqIdMock.mockClear();
    participantsUpdateEqGroupMock.mockClear();
    participantsUpdateIsMock.mockClear();
    participantsUpdateSelectMock.mockClear();
    participantsUpdateSingleMock.mockReset();
  });

  it("ist rate-limitiert nach zu vielen Versuchen für denselben Token", async () => {
    checkAndRecordAttemptMock.mockResolvedValue({
      limited: true,
      attemptId: null,
    });

    const result = await claimParticipant("token-1", "p-1");

    expect(result?.error).toMatch(/zu viele versuche/i);
    expect(checkAndRecordAttemptMock).toHaveBeenCalledWith(
      "wichteln-claim",
      "token-1",
      { maxAttempts: 20 },
    );
    expect(groupSelectMock).not.toHaveBeenCalled();
    expect(participantsUpdateMock).not.toHaveBeenCalled();
  });

  it("gibt einen Fehler zurück für einen unbekannten inviteToken, kein Update", async () => {
    groupSingleMock.mockResolvedValue({ data: null, error: null });

    const result = await claimParticipant("token-unbekannt", "p-1");

    expect(result?.error).toBeTruthy();
    expect(participantsUpdateMock).not.toHaveBeenCalled();
    expect(cookieSetMock).not.toHaveBeenCalled();
  });

  it("gibt einen Fehler zurück, wenn participantId nicht zu dieser Gruppe gehört, kein Update", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1" },
      error: null,
    });
    participantsSingleResultMock.mockResolvedValue({
      data: { id: "p-1", group_id: "group-fremd" },
      error: null,
    });

    const result = await claimParticipant("token-1", "p-1");

    expect(result?.error).toBeTruthy();
    expect(participantsUpdateMock).not.toHaveBeenCalled();
    expect(cookieSetMock).not.toHaveBeenCalled();
  });

  it("gibt einen Fehler zurück, wenn participantId gar nicht existiert, kein Update", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1" },
      error: null,
    });
    participantsSingleResultMock.mockResolvedValue({
      data: null,
      error: null,
    });

    const result = await claimParticipant("token-1", "p-unbekannt");

    expect(result?.error).toBeTruthy();
    expect(participantsUpdateMock).not.toHaveBeenCalled();
  });

  it("gibt eine Fehlermeldung zurück, wenn das Update 0 Zeilen betrifft (schon bestätigt)", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1" },
      error: null,
    });
    participantsSingleResultMock.mockResolvedValue({
      data: { id: "p-1", group_id: "group-1" },
      error: null,
    });
    participantsUpdateSingleMock.mockResolvedValue({
      data: null,
      error: { message: "no rows" },
    });

    const result = await claimParticipant("token-1", "p-1");

    expect(result).toEqual({
      error: "Dieser Name wurde gerade schon bestätigt.",
    });
    expect(cookieSetMock).not.toHaveBeenCalled();
  });

  it("claimt erfolgreich, setzt das Cookie und gibt den claimToken zurück", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1" },
      error: null,
    });
    participantsSingleResultMock.mockResolvedValue({
      data: { id: "p-1", group_id: "group-1" },
      error: null,
    });
    participantsUpdateSingleMock.mockResolvedValue({
      data: { claim_token: "neuer-claim-token" },
      error: null,
    });

    const result = await claimParticipant("token-1", "p-1");

    expect(result).toEqual({ claimToken: "neuer-claim-token" });
    expect(participantsUpdateEqIdMock).toHaveBeenCalledWith("id", "p-1");
    expect(participantsUpdateEqGroupMock).toHaveBeenCalledWith(
      "group_id",
      "group-1",
    );
    expect(participantsUpdateIsMock).toHaveBeenCalledWith("claim_token", null);
    expect(cookieSetMock).toHaveBeenCalledWith(
      "wichtel_claim_group-1",
      "neuer-claim-token",
      { httpOnly: true, sameSite: "lax", path: "/" },
    );
  });
});
