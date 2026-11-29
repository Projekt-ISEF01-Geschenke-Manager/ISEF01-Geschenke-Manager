import { describe, it, expect, vi, beforeEach } from "vitest";

const checkAndRecordAttemptMock = vi.fn();
const releaseAttemptMock = vi.fn();
vi.mock("@/lib/rate-limit", () => ({
  checkAndRecordAttempt: (...args: unknown[]) =>
    checkAndRecordAttemptMock(...args),
  releaseAttempt: (...args: unknown[]) => releaseAttemptMock(...args),
  RATE_LIMIT_MESSAGE:
    "Zu viele Versuche. Bitte warte 15 Minuten und versuche es erneut.",
}));

const cookieSetMock = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: cookieSetMock }),
}));

// Mocks fuer "wichtel_groups"
const groupSelectMock = vi.fn();
const groupEqMock = vi.fn();
const groupSingleMock = vi.fn();

// Mocks fuer "wichtel_participants" - select (Liste ohne .single(), fuer
// getGroupForJoin, bzw. mit .single(), fuer die Zugehoerigkeitspruefung in
// claimParticipant) und update (atomarer Claim-Versuch).
const participantsSelectMock = vi.fn();
const participantsSelectEqMock = vi.fn();
const participantsListResultMock = vi.fn();
const participantsSingleResultMock = vi.fn();

const participantsUpdateMock = vi.fn();
const participantsUpdateEqIdMock = vi.fn();
const participantsUpdateEqGroupMock = vi.fn();
const participantsUpdateIsMock = vi.fn();
const participantsUpdateSelectMock = vi.fn();
const participantsUpdateSingleMock = vi.fn();

function participantsEqChain(column: string, value: unknown) {
  participantsSelectEqMock(column, value);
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
            return {
              eq: (column: string, value: unknown) => {
                groupEqMock(column, value);
                return { single: groupSingleMock };
              },
            };
          },
        };
      }
      if (table === "wichtel_participants") {
        return {
          select: (columns: string) => {
            participantsSelectMock(columns);
            return {
              eq: (column: string, value: unknown) =>
                participantsEqChain(column, value),
            };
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
    groupEqMock.mockClear();
    groupSingleMock.mockReset();
    participantsSelectMock.mockClear();
    participantsSelectEqMock.mockClear();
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
    // Die Gruppensuche muss tatsächlich nach invite_token filtern, und die
    // Teilnehmerliste muss auf die aufgelöste Gruppe eingeschränkt sein -
    // sonst würde ein Test wie dieser auch bei einer falschen Spalte/einem
    // falschen Wert (z. B. einem Gruppen-Leak) noch grün bleiben.
    expect(groupEqMock).toHaveBeenCalledWith("invite_token", "token-1");
    expect(participantsSelectEqMock).toHaveBeenCalledWith(
      "group_id",
      "group-1",
    );
  });
});

describe("claimParticipant", () => {
  beforeEach(() => {
    checkAndRecordAttemptMock.mockReset();
    checkAndRecordAttemptMock.mockResolvedValue({
      limited: false,
      attemptId: "attempt-1",
    });
    releaseAttemptMock.mockReset();
    cookieSetMock.mockClear();
    groupSelectMock.mockClear();
    groupEqMock.mockClear();
    groupSingleMock.mockReset();
    participantsSelectMock.mockClear();
    participantsSelectEqMock.mockClear();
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
    expect(groupEqMock).toHaveBeenCalledWith("invite_token", "token-unbekannt");
    expect(participantsUpdateMock).not.toHaveBeenCalled();
    expect(cookieSetMock).not.toHaveBeenCalled();
    expect(releaseAttemptMock).not.toHaveBeenCalled();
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
    // Die Zugehoerigkeitspruefung muss tatsaechlich nach der participantId
    // suchen - sonst wuerde dieser Test auch bei einer falschen Spalte/einem
    // Gruppen-Leak-Bug noch gruen bleiben.
    expect(participantsSelectEqMock).toHaveBeenCalledWith("id", "p-1");
    expect(participantsUpdateMock).not.toHaveBeenCalled();
    expect(cookieSetMock).not.toHaveBeenCalled();
    expect(releaseAttemptMock).not.toHaveBeenCalled();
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
    // Ein 0-Zeilen-Update (schon bestätigt) ist kein erfolgreicher Claim -
    // die Reservierung darf dafür NICHT freigegeben werden, sonst würden
    // genau die wiederholten/böswilligen Versuche, die das Rate-Limit
    // eigentlich bremsen soll, folgenlos bleiben.
    expect(releaseAttemptMock).not.toHaveBeenCalled();
  });

  it("claimt erfolgreich, setzt das Cookie, gibt den claimToken zurück und gibt die Rate-Limit-Reservierung frei", async () => {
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
    expect(groupEqMock).toHaveBeenCalledWith("invite_token", "token-1");
    expect(participantsSelectEqMock).toHaveBeenCalledWith("id", "p-1");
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
    // Erfolgreicher Claim gibt die Rate-Limit-Reservierung wieder frei (wie
    // ein erfolgreicher Login in auth.ts) - identifier ist der Einladungs-
    // Token, den sich die ganze Gruppe teilt, ein legitimer Beitritt soll
    // also nicht selbst zum Aussperren des Rests der Gruppe beitragen.
    expect(releaseAttemptMock).toHaveBeenCalledWith("attempt-1");
  });

  it("gibt bei zwei aufeinanderfolgenden erfolgreichen Claims (unterschiedliche Teilnehmer, gleicher Einladungs-Token) jeweils die eigene Reservierung frei", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1" },
      error: null,
    });

    checkAndRecordAttemptMock.mockResolvedValueOnce({
      limited: false,
      attemptId: "attempt-A",
    });
    participantsSingleResultMock.mockResolvedValueOnce({
      data: { id: "p-1", group_id: "group-1" },
      error: null,
    });
    participantsUpdateSingleMock.mockResolvedValueOnce({
      data: { claim_token: "claim-token-a" },
      error: null,
    });

    const first = await claimParticipant("token-1", "p-1");
    expect(first).toEqual({ claimToken: "claim-token-a" });
    expect(releaseAttemptMock).toHaveBeenCalledWith("attempt-A");

    // Zweiter Beitritt über denselben Einladungs-Token - da der erste
    // erfolgreiche Claim seine Reservierung freigegeben hat, bleibt im
    // geteilten Budget Platz; das bildet checkAndRecordAttempt hier nach,
    // indem es für diesen Aufruf erneut "nicht limitiert" liefert.
    checkAndRecordAttemptMock.mockResolvedValueOnce({
      limited: false,
      attemptId: "attempt-B",
    });
    participantsSingleResultMock.mockResolvedValueOnce({
      data: { id: "p-2", group_id: "group-1" },
      error: null,
    });
    participantsUpdateSingleMock.mockResolvedValueOnce({
      data: { claim_token: "claim-token-b" },
      error: null,
    });

    const second = await claimParticipant("token-1", "p-2");
    expect(second).toEqual({ claimToken: "claim-token-b" });
    expect(releaseAttemptMock).toHaveBeenCalledWith("attempt-B");
    expect(releaseAttemptMock).toHaveBeenCalledTimes(2);
  });
});
