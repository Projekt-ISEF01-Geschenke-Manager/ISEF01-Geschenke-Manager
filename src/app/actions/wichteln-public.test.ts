import { describe, it, expect, vi, beforeEach } from "vitest";

const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => revalidatePathMock(path),
}));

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
const cookieGetMock = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: cookieSetMock, get: cookieGetMock }),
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

// Mocks fuer den Insert-Pfad von "wichtel_participants" (joinGroupWithNewName
// - neuer, selbst eingetragener Name statt Bestaetigen eines vorgegebenen).
const participantsInsertMock = vi.fn();
const participantsInsertSelectMock = vi.fn();
const participantsInsertSingleMock = vi.fn();

// Mocks fuer "wichtel_assignments" (select(...).eq(...).single(), fuer
// getParticipantByClaimToken nach dem Losen).
const assignmentsSelectMock = vi.fn();
const assignmentsEqMock = vi.fn();
const assignmentsSingleMock = vi.fn();
// claimParticipant: reine Existenz-Pruefung (select(..., { head: true }))
// fuer die Gruppe - liefert nur eine Anzahl, nie Zeilen.
const assignmentsCountEqMock = vi.fn();
const assignmentsCountResultMock = vi.fn();

// Mocks fuer "wichtel_wishes" - select(...).eq("participant_id", ...) ohne
// .single() (Liste, sowohl fuer die eigene Wunschliste als auch - nach dem
// Losen - fuer die der zugeteilten Person), insert(...) (upsertWish) und
// delete().eq(...).eq(...) (deleteWish, participant_id-Filter im selben
// Aufruf).
const wishesSelectMock = vi.fn();
const wishesSelectEqMock = vi.fn();
const wishesListResultMock = vi.fn();
const wishesInsertMock = vi.fn();
const wishesInsertResultMock = vi.fn();
const wishesDeleteMock = vi.fn();
const wishesDeleteEqIdMock = vi.fn();
const wishesDeleteEqParticipantMock = vi.fn();
const wishesDeleteResultMock = vi.fn();

// Mocks fuer den Update-Pfad von "wichtel_wishes" (upsertWish im
// Bearbeiten-Modus - wishId gesetzt).
const wishesUpdateMock = vi.fn();
const wishesUpdateEqIdMock = vi.fn();
const wishesUpdateEqParticipantMock = vi.fn();
const wishesUpdateResultMock = vi.fn();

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
          insert: (values: unknown) => {
            participantsInsertMock(values);
            return {
              select: (cols: string) => {
                participantsInsertSelectMock(cols);
                return { single: participantsInsertSingleMock };
              },
            };
          },
        };
      }
      if (table === "wichtel_assignments") {
        return {
          select: (columns: string, options?: { count?: string; head?: boolean }) => {
            if (options?.head === true) {
              return {
                eq: (column: string, value: unknown) => {
                  assignmentsCountEqMock(column, value);
                  return Promise.resolve(assignmentsCountResultMock());
                },
              };
            }
            assignmentsSelectMock(columns);
            return {
              eq: (column: string, value: unknown) => {
                assignmentsEqMock(column, value);
                return { single: assignmentsSingleMock };
              },
            };
          },
        };
      }
      if (table === "wichtel_wishes") {
        return {
          select: (columns: string) => {
            wishesSelectMock(columns);
            return {
              eq: (column: string, value: unknown) => {
                wishesSelectEqMock(column, value);
                return Promise.resolve(wishesListResultMock());
              },
            };
          },
          insert: (values: unknown) => {
            wishesInsertMock(values);
            return Promise.resolve(wishesInsertResultMock());
          },
          delete: () => {
            wishesDeleteMock();
            return {
              eq: (column: string, value: unknown) => {
                wishesDeleteEqIdMock(column, value);
                return {
                  eq: (column2: string, value2: unknown) => {
                    wishesDeleteEqParticipantMock(column2, value2);
                    return Promise.resolve(wishesDeleteResultMock());
                  },
                };
              },
            };
          },
          update: (values: unknown) => {
            wishesUpdateMock(values);
            return {
              eq: (column: string, value: unknown) => {
                wishesUpdateEqIdMock(column, value);
                return {
                  eq: (column2: string, value2: unknown) => {
                    wishesUpdateEqParticipantMock(column2, value2);
                    return Promise.resolve(wishesUpdateResultMock());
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

const {
  getGroupForJoin,
  claimParticipant,
  joinGroupWithNewName,
  getParticipantByClaimToken,
  upsertWish,
  deleteWish,
} = await import("./wichteln-public");

describe("getGroupForJoin", () => {
  beforeEach(() => {
    groupSelectMock.mockClear();
    groupEqMock.mockClear();
    groupSingleMock.mockReset();
    participantsSelectMock.mockClear();
    participantsSelectEqMock.mockClear();
    participantsListResultMock.mockReset();
    cookieGetMock.mockReset();
  });

  it("gibt null zurück für einen unbekannten Token", async () => {
    groupSingleMock.mockResolvedValue({ data: null, error: null });

    const result = await getGroupForJoin("token-unbekannt");

    expect(result).toBeNull();
  });

  it("liefert alle Teilnehmer mit claimed = (claim_token !== null)", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1", name: "Büro-Wichteln", drawn_at: null },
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
      drawn: false,
      ownClaimToken: null,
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

  it("meldet drawn = true, sobald die Gruppe ausgelost ist - ohne weitere Details zur Auslosung", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1", name: "Büro-Wichteln", drawn_at: "2026-12-01T10:00:00Z" },
      error: null,
    });
    participantsListResultMock.mockResolvedValue({ data: [], error: null });

    const result = await getGroupForJoin("token-1");

    expect(result?.drawn).toBe(true);
    expect(JSON.stringify(result)).not.toContain("2026-12-01");
  });

  it("gibt den eigenen Cookie-Token zurück, wenn er noch zu einer Person dieser Gruppe gehört", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1", name: "Büro-Wichteln", drawn_at: null },
      error: null,
    });
    participantsListResultMock.mockResolvedValue({
      data: [
        { id: "p-1", name: "Anna", claim_token: "mein-token" },
        { id: "p-2", name: "Ben", claim_token: "fremder-token" },
      ],
      error: null,
    });
    cookieGetMock.mockReturnValue({ value: "mein-token" });

    const result = await getGroupForJoin("token-1");

    expect(cookieGetMock).toHaveBeenCalledWith("wichtel_claim_group-1");
    expect(result?.ownClaimToken).toBe("mein-token");
    // Nur der eigene Token - nie der einer anderen Person.
    expect(JSON.stringify(result)).not.toContain("fremder-token");
  });

  it("ignoriert einen veralteten Cookie-Token (nach Zurücksetzen/Entfernen), statt ihn weiterzugeben", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1", name: "Büro-Wichteln", drawn_at: null },
      error: null,
    });
    participantsListResultMock.mockResolvedValue({
      data: [{ id: "p-1", name: "Anna", claim_token: null }],
      error: null,
    });
    cookieGetMock.mockReturnValue({ value: "alter-token" });

    const result = await getGroupForJoin("token-1");

    expect(result?.ownClaimToken).toBeNull();
    expect(JSON.stringify(result)).not.toContain("alter-token");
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
    assignmentsCountEqMock.mockClear();
    assignmentsCountResultMock.mockReset();
    assignmentsCountResultMock.mockReturnValue({ count: 0, error: null });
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
      data: { id: "group-1", drawn_at: null },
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
      data: { id: "group-1", drawn_at: null },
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

  it("lehnt einen Claim ab, sobald die Gruppe ausgelost ist - kein Update, kein Cookie", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1", drawn_at: "2026-12-01T10:00:00Z" },
      error: null,
    });
    participantsSingleResultMock.mockResolvedValue({
      data: { id: "p-1", group_id: "group-1" },
      error: null,
    });

    const result = await claimParticipant("token-1", "p-1");

    expect(result).toEqual({
      error:
        "Diese Gruppe wurde schon ausgelost. Es können keine neuen Namen mehr bestätigt werden.",
    });
    expect(groupSelectMock).toHaveBeenCalledWith("id, drawn_at");
    expect(participantsUpdateMock).not.toHaveBeenCalled();
    expect(cookieSetMock).not.toHaveBeenCalled();
    expect(releaseAttemptMock).not.toHaveBeenCalled();
  });

  it(
    "lehnt einen Claim ab, wenn es für die Gruppe schon Zuordnungen gibt - auch wenn drawn_at " +
      "(z. B. per direktem RLS-Update der Organisator:in) wieder auf null steht",
    async () => {
      groupSingleMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsSingleResultMock.mockResolvedValue({
        data: { id: "p-1", group_id: "group-1" },
        error: null,
      });
      assignmentsCountResultMock.mockReturnValue({ count: 3, error: null });

      const result = await claimParticipant("token-1", "p-1");

      expect(result).toEqual({
        error:
          "Diese Gruppe wurde schon ausgelost. Es können keine neuen Namen mehr bestätigt werden.",
      });
      expect(assignmentsCountEqMock).toHaveBeenCalledWith("group_id", "group-1");
      // Nur die Anzahl - nie die Zuordnungs-Zeilen selbst.
      expect(assignmentsSelectMock).not.toHaveBeenCalled();
      expect(participantsUpdateMock).not.toHaveBeenCalled();
      expect(cookieSetMock).not.toHaveBeenCalled();
    },
  );

  it("lehnt einen Claim ab, wenn die Zuordnungs-Prüfung fehlschlägt (im Zweifel sperren)", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1", drawn_at: null },
      error: null,
    });
    assignmentsCountResultMock.mockReturnValue({ count: null, error: { message: "boom" } });

    const result = await claimParticipant("token-1", "p-1");

    expect(result?.error).toBeTruthy();
    expect(participantsUpdateMock).not.toHaveBeenCalled();
  });

  it("gibt eine Fehlermeldung zurück, wenn das Update 0 Zeilen betrifft (schon bestätigt)", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1", drawn_at: null },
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
      data: { id: "group-1", drawn_at: null },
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
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        // Ein Jahr statt Sitzungs-Cookie: nach dem Losen gibt es kein
        // Zuruecksetzen durch die Organisator:in mehr, der Cookie (bzw. der
        // gespeicherte Link) ist dann der einzige Weg zurueck.
        maxAge: 60 * 60 * 24 * 365,
        secure: false,
      },
    );
    // Erfolgreicher Claim gibt die Rate-Limit-Reservierung wieder frei (wie
    // ein erfolgreicher Login in auth.ts) - identifier ist der Einladungs-
    // Token, den sich die ganze Gruppe teilt, ein legitimer Beitritt soll
    // also nicht selbst zum Aussperren des Rests der Gruppe beitragen.
    expect(releaseAttemptMock).toHaveBeenCalledWith("attempt-1");
  });

  it("gibt bei zwei aufeinanderfolgenden erfolgreichen Claims (unterschiedliche Teilnehmer, gleicher Einladungs-Token) jeweils die eigene Reservierung frei", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1", drawn_at: null },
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

describe("joinGroupWithNewName", () => {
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
    participantsListResultMock.mockReset();
    participantsInsertMock.mockClear();
    participantsInsertSelectMock.mockClear();
    participantsInsertSingleMock.mockReset();
    assignmentsCountEqMock.mockClear();
    assignmentsCountResultMock.mockReset();
    assignmentsCountResultMock.mockReturnValue({ count: 0, error: null });
  });

  it("lehnt einen leeren Namen ab, ohne Rate-Limit oder DB-Zugriff", async () => {
    const result = await joinGroupWithNewName("token-1", "   ");

    expect(result?.error).toBeTruthy();
    expect(checkAndRecordAttemptMock).not.toHaveBeenCalled();
    expect(groupSelectMock).not.toHaveBeenCalled();
  });

  it("lehnt einen zu langen Namen ab, ohne Rate-Limit oder DB-Zugriff", async () => {
    const result = await joinGroupWithNewName("token-1", "x".repeat(81));

    expect(result?.error).toBeTruthy();
    expect(checkAndRecordAttemptMock).not.toHaveBeenCalled();
  });

  it("ist rate-limitiert nach zu vielen Versuchen für denselben Einladungs-Token", async () => {
    checkAndRecordAttemptMock.mockResolvedValue({
      limited: true,
      attemptId: null,
    });

    const result = await joinGroupWithNewName("token-1", "Jamie");

    expect(result?.error).toMatch(/zu viele versuche/i);
    expect(checkAndRecordAttemptMock).toHaveBeenCalledWith(
      "wichteln-claim",
      "token-1",
      { maxAttempts: 20 },
    );
    expect(groupSelectMock).not.toHaveBeenCalled();
    expect(participantsInsertMock).not.toHaveBeenCalled();
  });

  it("gibt einen Fehler zurück für einen unbekannten inviteToken, kein Insert", async () => {
    groupSingleMock.mockResolvedValue({ data: null, error: null });

    const result = await joinGroupWithNewName("token-unbekannt", "Jamie");

    expect(result?.error).toBeTruthy();
    expect(participantsInsertMock).not.toHaveBeenCalled();
  });

  it("lehnt einen Beitritt ab, sobald die Gruppe ausgelost ist - kein Insert, kein Cookie", async () => {
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1", drawn_at: "2026-12-01T10:00:00Z" },
      error: null,
    });

    const result = await joinGroupWithNewName("token-1", "Jamie");

    expect(result?.error).toMatch(/schon ausgelost/i);
    expect(participantsInsertMock).not.toHaveBeenCalled();
    expect(cookieSetMock).not.toHaveBeenCalled();
  });

  it(
    "lehnt einen Beitritt ab, wenn es für die Gruppe schon Zuordnungen gibt - auch wenn " +
      "drawn_at (z. B. per direktem RLS-Update der Organisator:in) wieder auf null steht",
    async () => {
      groupSingleMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      assignmentsCountResultMock.mockReturnValue({ count: 2, error: null });

      const result = await joinGroupWithNewName("token-1", "Jamie");

      expect(result?.error).toMatch(/schon ausgelost/i);
      expect(assignmentsCountEqMock).toHaveBeenCalledWith("group_id", "group-1");
      expect(participantsInsertMock).not.toHaveBeenCalled();
    },
  );

  it(
    "lehnt einen in dieser Gruppe schon vergebenen Namen ab (Groß/Kleinschreibung " +
      "ignorierend), ohne einen Insert zu versuchen",
    async () => {
      groupSingleMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({
        data: [{ name: "Anna" }],
        error: null,
      });

      const result = await joinGroupWithNewName("token-1", "anna");

      expect(result?.error).toMatch(/schon vergeben/i);
      expect(participantsSelectEqMock).toHaveBeenCalledWith("group_id", "group-1");
      expect(participantsInsertMock).not.toHaveBeenCalled();
    },
  );

  it(
    "fängt eine Race Condition beim Insert (unique(group_id, name) schlägt trotz " +
      "Vorab-Prüfung zu) mit derselben freundlichen Meldung ab",
    async () => {
      groupSingleMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({ data: [], error: null });
      participantsInsertSingleMock.mockResolvedValue({
        data: null,
        error: { message: "duplicate key value violates unique constraint" },
      });

      const result = await joinGroupWithNewName("token-1", "Jamie");

      expect(result?.error).toMatch(/schon vergeben/i);
      expect(cookieSetMock).not.toHaveBeenCalled();
    },
  );

  it(
    "legt erfolgreich eine neue, schon bestätigte Person an und setzt das Cookie",
    async () => {
      groupSingleMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({
        data: [{ name: "Anna" }],
        error: null,
      });
      participantsInsertSingleMock.mockResolvedValue({
        data: { claim_token: "neuer-claim-token" },
        error: null,
      });

      const result = await joinGroupWithNewName("token-1", "  Jamie  ");

      expect(result).toEqual({ claimToken: "neuer-claim-token" });
      // Name wird getrimmt gespeichert.
      expect(participantsInsertMock).toHaveBeenCalledWith(
        expect.objectContaining({ group_id: "group-1", name: "Jamie" }),
      );
      expect(cookieSetMock).toHaveBeenCalledWith(
        "wichtel_claim_group-1",
        "neuer-claim-token",
        expect.objectContaining({ maxAge: 60 * 60 * 24 * 365 }),
      );
    },
  );

  it(
    "gibt die Rate-Limit-Reservierung NIE frei, auch nicht bei Erfolg - anders als " +
      "claimParticipant legt jeder erfolgreiche Aufruf eine komplett neue Identität an, " +
      "ohne diese Bremse könnte man beliebig viele erfundene, auslosbare Personen anlegen",
    async () => {
      groupSingleMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({ data: [], error: null });
      participantsInsertSingleMock.mockResolvedValue({
        data: { claim_token: "neuer-claim-token" },
        error: null,
      });

      await joinGroupWithNewName("token-1", "Jamie");

      expect(releaseAttemptMock).not.toHaveBeenCalled();
    },
  );
});

describe("getParticipantByClaimToken", () => {
  beforeEach(() => {
    participantsSelectMock.mockClear();
    participantsSelectEqMock.mockClear();
    participantsSingleResultMock.mockReset();
    groupSelectMock.mockClear();
    groupEqMock.mockClear();
    groupSingleMock.mockReset();
    assignmentsSelectMock.mockClear();
    assignmentsEqMock.mockClear();
    assignmentsSingleMock.mockReset();
    wishesSelectMock.mockClear();
    wishesSelectEqMock.mockClear();
    wishesListResultMock.mockReset();
  });

  it("gibt null zurück für einen unbekannten Claim-Token", async () => {
    participantsSingleResultMock.mockResolvedValue({ data: null, error: null });

    const result = await getParticipantByClaimToken("token-unbekannt");

    expect(result).toBeNull();
    expect(participantsSelectEqMock).toHaveBeenCalledWith(
      "claim_token",
      "token-unbekannt",
    );
  });

  it(
    "liefert vor dem Losen (drawn_at = null) phase 'waiting' mit den eigenen Wünschen",
    async () => {
      participantsSingleResultMock.mockResolvedValueOnce({
        data: { id: "p-1", name: "Anna", group_id: "group-1" },
        error: null,
      });
      groupSingleMock.mockResolvedValue({
        data: { drawn_at: null },
        error: null,
      });
      wishesListResultMock.mockResolvedValueOnce({
        data: [{ id: "w-1", title: "Buch", link: null }],
        error: null,
      });

      const result = await getParticipantByClaimToken("token-1");

      expect(result).toEqual({
        phase: "waiting",
        participantId: "p-1",
        name: "Anna",
        wishes: [{ id: "w-1", title: "Buch", link: null }],
      });
      expect(groupEqMock).toHaveBeenCalledWith("id", "group-1");
      expect(wishesSelectEqMock).toHaveBeenCalledWith("participant_id", "p-1");
      // Vor dem Losen gibt es noch keine Zuordnung - sie darf gar nicht erst
      // abgefragt werden.
      expect(assignmentsSelectMock).not.toHaveBeenCalled();
    },
  );

  it(
    "liefert nach dem Losen phase 'assigned' mit receiverName + receiverWishes, " +
      "ohne eigene Wünsche und die der beschenkten Person zu verwechseln",
    async () => {
      participantsSelectMock.mockClear();
      participantsSingleResultMock
        // 1. Aufruf: eigene Person über den Claim-Token
        .mockResolvedValueOnce({
          data: { id: "p-1", name: "Anna", group_id: "group-1" },
          error: null,
        })
        // 2. Aufruf: die zugeteilte Person (receiver) über ihre id
        .mockResolvedValueOnce({
          data: { id: "p-2", name: "Ben" },
          error: null,
        });
      groupSingleMock.mockResolvedValue({
        data: { drawn_at: "2026-12-01T00:00:00.000Z" },
        error: null,
      });
      assignmentsSingleMock.mockResolvedValue({
        data: { receiver_id: "p-2" },
        error: null,
      });
      wishesListResultMock
        // 1. Aufruf: eigene Wünsche (myWishes)
        .mockResolvedValueOnce({
          data: [{ id: "w-own", title: "Eigener Wunsch", link: null }],
          error: null,
        })
        // 2. Aufruf: Wünsche der beschenkten Person (receiverWishes)
        .mockResolvedValueOnce({
          data: [{ id: "w-receiver", title: "Wunsch von Ben", link: null }],
          error: null,
        });

      const result = await getParticipantByClaimToken("token-1");

      expect(result).toEqual({
        phase: "assigned",
        participantId: "p-1",
        name: "Anna",
        myWishes: [{ id: "w-own", title: "Eigener Wunsch", link: null }],
        receiverName: "Ben",
        receiverWishes: [
          { id: "w-receiver", title: "Wunsch von Ben", link: null },
        ],
      });
      // Die Zuordnung muss nach giver_id = der eigenen participantId gesucht
      // werden, sonst könnte man an die Zuordnung einer fremden Person
      // geraten.
      expect(assignmentsEqMock).toHaveBeenCalledWith("giver_id", "p-1");
      // Die Wunschlisten-Abfragen müssen tatsächlich nach den jeweils
      // richtigen participant_id-Werten filtern - sonst könnten myWishes
      // und receiverWishes vertauscht werden, ohne dass dieser Test es
      // bemerkt.
      expect(wishesSelectEqMock).toHaveBeenNthCalledWith(
        1,
        "participant_id",
        "p-1",
      );
      expect(wishesSelectEqMock).toHaveBeenNthCalledWith(
        2,
        "participant_id",
        "p-2",
      );
    },
  );
});

describe("upsertWish", () => {
  function wishFormData(title?: string, link?: string) {
    const fd = new FormData();
    if (title !== undefined) fd.set("title", title);
    if (link !== undefined) fd.set("link", link);
    return fd;
  }

  beforeEach(() => {
    checkAndRecordAttemptMock.mockReset();
    checkAndRecordAttemptMock.mockResolvedValue({
      limited: false,
      attemptId: "attempt-1",
    });
    participantsSelectMock.mockClear();
    participantsSelectEqMock.mockClear();
    participantsSingleResultMock.mockReset();
    wishesInsertMock.mockClear();
    wishesInsertResultMock.mockReset();
    wishesUpdateMock.mockClear();
    wishesUpdateEqIdMock.mockClear();
    wishesUpdateEqParticipantMock.mockClear();
    wishesUpdateResultMock.mockReset();
    revalidatePathMock.mockClear();
  });

  function wishFormDataWithId(wishId: string, title?: string, link?: string) {
    const fd = wishFormData(title, link);
    fd.set("wishId", wishId);
    return fd;
  }

  it("lehnt einen leeren Titel ab, ohne Rate-Limit oder DB-Zugriff", async () => {
    const result = await upsertWish(
      "token-1",
      undefined,
      wishFormData("   "),
    );

    expect(result?.error).toBeTruthy();
    expect(checkAndRecordAttemptMock).not.toHaveBeenCalled();
    expect(participantsSelectMock).not.toHaveBeenCalled();
    expect(wishesInsertMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it(
    "lehnt einen Link ab, der kein gültiger http(s)-Link ist, ohne Rate-Limit " +
      "oder DB-Zugriff - der Link wird später der beschenkten Person angezeigt",
    async () => {
      const result = await upsertWish(
        "token-1",
        undefined,
        wishFormData("Ein Buch", "javascript:alert(1)"),
      );

      expect(result?.error).toBeTruthy();
      expect(checkAndRecordAttemptMock).not.toHaveBeenCalled();
      expect(participantsSelectMock).not.toHaveBeenCalled();
      expect(wishesInsertMock).not.toHaveBeenCalled();
    },
  );

  it("ist rate-limitiert nach zu vielen Versuchen für denselben Claim-Token", async () => {
    checkAndRecordAttemptMock.mockResolvedValue({
      limited: true,
      attemptId: null,
    });

    const result = await upsertWish(
      "token-1",
      undefined,
      wishFormData("Ein Buch"),
    );

    expect(result?.error).toMatch(/zu viele versuche/i);
    expect(checkAndRecordAttemptMock).toHaveBeenCalledWith(
      "wichteln-wish",
      "token-1",
      expect.any(Object),
    );
    expect(wishesInsertMock).not.toHaveBeenCalled();
  });

  it("gibt einen Fehler zurück für einen unbekannten Claim-Token, kein Insert", async () => {
    participantsSingleResultMock.mockResolvedValue({ data: null, error: null });

    const result = await upsertWish(
      "token-unbekannt",
      undefined,
      wishFormData("Ein Buch"),
    );

    expect(result?.error).toBeTruthy();
    expect(wishesInsertMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("gibt den DB-Fehler zurück, ohne die Route neu zu validieren", async () => {
    participantsSingleResultMock.mockResolvedValue({
      data: { id: "p-1" },
      error: null,
    });
    wishesInsertResultMock.mockResolvedValue({
      error: { message: "db down" },
    });

    const result = await upsertWish(
      "token-1",
      undefined,
      wishFormData("Ein Buch"),
    );

    expect(result).toEqual({ error: "Das hat nicht geklappt. Bitte versuche es erneut." });
    // Nur bei Erfolg neu validieren - wie bei toggleGiftStatusViaSharedLink
    // (shared-gifts.ts), ein Fehlschlag beim Insert darf die Route nicht
    // trotzdem neu rendern.
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it(
    "schreibt participant_id aus dem aufgelösten Claim-Token, nie aus formData, " +
      "und validiert danach die persönliche Seite neu",
    async () => {
      participantsSingleResultMock.mockResolvedValue({
        data: { id: "p-1" },
        error: null,
      });
      wishesInsertResultMock.mockResolvedValue({ error: null });

      const fd = wishFormData("Ein Buch", "https://example.com/buch");
      // Ein manipulierter Zusatz-Eintrag, um sicherzustellen, dass die
      // Aktion niemals eine participant_id aus formData übernimmt, selbst
      // wenn eine veränderte Anfrage versucht, eine unterzuschieben.
      fd.set("participant_id", "fremde-person");
      fd.set("participantId", "fremde-person");

      const result = await upsertWish("token-1", undefined, fd);

      expect(result).toEqual({ success: true });
      expect(participantsSelectEqMock).toHaveBeenCalledWith(
        "claim_token",
        "token-1",
      );
      expect(wishesInsertMock).toHaveBeenCalledWith({
        participant_id: "p-1",
        title: "Ein Buch",
        link: "https://example.com/buch",
      });
      // revalidatePath muss mit dem claimToken aus dem Argument laufen, nicht
      // z. B. mit der participantId oder einem anderen Wert.
      expect(revalidatePathMock).toHaveBeenCalledWith("/wichteln/p/token-1");
      expect(wishesUpdateMock).not.toHaveBeenCalled();
    },
  );

  it(
    "bearbeitet (statt anzulegen), wenn ein wishId-Feld mitkommt - der " +
      "participant_id-Filter im selben update()-Aufruf wie die wishId verhindert " +
      "das Bearbeiten fremder Wünsche, gleiches Prinzip wie bei deleteWish",
    async () => {
      participantsSingleResultMock.mockResolvedValue({
        data: { id: "p-1" },
        error: null,
      });
      wishesUpdateResultMock.mockResolvedValue({ error: null });

      const fd = wishFormDataWithId(
        "wish-1",
        "Neuer Titel",
        "https://example.com/neu",
      );

      const result = await upsertWish("token-1", undefined, fd);

      expect(result).toEqual({ success: true });
      expect(wishesInsertMock).not.toHaveBeenCalled();
      expect(wishesUpdateMock).toHaveBeenCalledWith({
        title: "Neuer Titel",
        link: "https://example.com/neu",
      });
      expect(wishesUpdateEqIdMock).toHaveBeenCalledWith("id", "wish-1");
      expect(wishesUpdateEqParticipantMock).toHaveBeenCalledWith(
        "participant_id",
        "p-1",
      );
      expect(revalidatePathMock).toHaveBeenCalledWith("/wichteln/p/token-1");
    },
  );

  it("gibt beim Bearbeiten den DB-Fehler zurück, ohne die Route neu zu validieren", async () => {
    participantsSingleResultMock.mockResolvedValue({
      data: { id: "p-1" },
      error: null,
    });
    wishesUpdateResultMock.mockResolvedValue({ error: { message: "db down" } });

    const result = await upsertWish(
      "token-1",
      undefined,
      wishFormDataWithId("wish-1", "Titel"),
    );

    expect(result).toEqual({ error: "Das hat nicht geklappt. Bitte versuche es erneut." });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

describe("deleteWish", () => {
  beforeEach(() => {
    participantsSelectMock.mockClear();
    participantsSelectEqMock.mockClear();
    participantsSingleResultMock.mockReset();
    wishesDeleteMock.mockClear();
    wishesDeleteEqIdMock.mockClear();
    wishesDeleteEqParticipantMock.mockClear();
    wishesDeleteResultMock.mockReset();
    revalidatePathMock.mockClear();
  });

  it("gibt einen Fehler zurück für einen unbekannten Claim-Token, kein Delete", async () => {
    participantsSingleResultMock.mockResolvedValue({ data: null, error: null });

    const result = await deleteWish("token-unbekannt", "wish-1");

    expect(result?.error).toBeTruthy();
    expect(wishesDeleteMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("gibt den DB-Fehler zurück, ohne die Route neu zu validieren", async () => {
    participantsSingleResultMock.mockResolvedValue({
      data: { id: "p-1" },
      error: null,
    });
    wishesDeleteResultMock.mockResolvedValue({
      error: { message: "db down" },
    });

    const result = await deleteWish("token-1", "wish-1");

    expect(result).toEqual({ error: "Das hat nicht geklappt. Bitte versuche es erneut." });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it(
    "lehnt eine wishId ab, die nicht der eigenen participant_id gehört - " +
      "der participant_id-Filter läuft im selben delete()-Aufruf mit, und " +
      "validiert bei Erfolg die persönliche Seite neu",
    async () => {
      participantsSingleResultMock.mockResolvedValue({
        data: { id: "p-1" },
        error: null,
      });
      wishesDeleteResultMock.mockResolvedValue({ error: null });

      const result = await deleteWish("token-1", "wish-fremd");

      expect(result).toBeUndefined();
      // Der entscheidende Sicherheits-Check: Das delete() muss tatsächlich
      // sowohl nach der wishId ALS AUCH nach der aus dem Claim-Token
      // aufgelösten participant_id filtern - sonst könnte eine fremde
      // wishId jede beliebige Person treffen, auch ohne RLS-Backstop.
      expect(wishesDeleteEqIdMock).toHaveBeenCalledWith("id", "wish-fremd");
      expect(wishesDeleteEqParticipantMock).toHaveBeenCalledWith(
        "participant_id",
        "p-1",
      );
      expect(revalidatePathMock).toHaveBeenCalledWith("/wichteln/p/token-1");
    },
  );
});
