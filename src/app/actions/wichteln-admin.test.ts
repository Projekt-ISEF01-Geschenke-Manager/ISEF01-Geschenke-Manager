import { describe, it, expect, vi, beforeEach } from "vitest";

const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string, type?: string) => revalidatePathMock(path, type),
}));

const redirectMock = vi.fn();
vi.mock("next/navigation", () => ({
  redirect: (path: string) => redirectMock(path),
}));

// requireUser() wird hier als Ganzes gemockt (eigenes Redirect-Verhalten bei
// fehlendem Login ist bereits in server.test.ts abgedeckt - gleiches Muster
// wie requireAdminMock in admin.test.ts).
const requireUserMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  requireUser: (...args: unknown[]) => requireUserMock(...args),
}));

// drawAssignments (Task 2) wird hier als reine Abhaengigkeit gemockt - ihr
// eigenes Verhalten (Fisher-Yates, Ausschluss-Pruefung in beide Richtungen,
// maxAttempts) ist bereits in wichtel-draw.test.ts abgedeckt. drawGroup soll
// hier nur auf die Orchestrierung (Gates, atomare Sperre, Insert) geprueft
// werden, nicht auf den Zufall des echten Algorithmus.
const drawAssignmentsMock = vi.fn();
vi.mock("@/lib/wichtel-draw", () => ({
  drawAssignments: (...args: unknown[]) => drawAssignmentsMock(...args),
}));

// Mocks fuer den AUTHENTIFIZIERTEN Client (requireUser().supabase) - liest
// ausschliesslich "wichtel_groups", die einzige der fuenf Tabellen mit einer
// echten RLS-Policy fuer eingeloggte Nutzer:innen (user_id = auth.uid()).
// Sowohl listGroups() (Liste ohne .eq(), nur .order()) als auch
// getGroupProgress()/addParticipant()/removeParticipant() (Zugehoerigkeits-
// Pruefung per .eq("id", groupId).single()) laufen darueber.
const authGroupsSelectMock = vi.fn();
const authGroupsEqMock = vi.fn();
const authGroupsSingleResultMock = vi.fn();
const authGroupsOrderMock = vi.fn();
const authGroupsListResultMock = vi.fn();
// deleteGroup: die Loesch-Operation selbst (ueber den authentifizierten
// Client) ist die Zugehoerigkeits-Pruefung - RLS laesst eine fremde groupId
// gar nicht erst treffen, kein separates vorheriges Select noetig.
const authGroupsDeleteMock = vi.fn();
const authGroupsDeleteEqMock = vi.fn();
const authGroupsDeleteSelectMock = vi.fn();
const authGroupsDeleteSingleResultMock = vi.fn();

const authSupabase = {
  from: (table: string) => {
    if (table !== "wichtel_groups") {
      throw new Error(
        `Unerwartete Tabelle (authentifizierter Client) in Test: ${table}`,
      );
    }
    return {
      select: (columns: string) => {
        authGroupsSelectMock(columns);
        return {
          eq: (column: string, value: unknown) => {
            authGroupsEqMock(column, value);
            return { single: () => Promise.resolve(authGroupsSingleResultMock()) };
          },
          order: (column: string, opts: unknown) => {
            authGroupsOrderMock(column, opts);
            return Promise.resolve(authGroupsListResultMock());
          },
        };
      },
      delete: () => {
        authGroupsDeleteMock();
        return {
          eq: (column: string, value: unknown) => {
            authGroupsDeleteEqMock(column, value);
            return {
              select: (columns: string) => {
                authGroupsDeleteSelectMock(columns);
                return {
                  single: () => Promise.resolve(authGroupsDeleteSingleResultMock()),
                };
              },
            };
          },
        };
      },
    };
  },
};

// Mocks fuer den SERVICE-ROLE-Client (createServiceClient()) - deckt
// "wichtel_groups" (nur Insert, in createGroup) sowie die vier Tabellen ohne
// RLS-Policy fuer eingeloggte Nutzer:innen ab: "wichtel_participants",
// "wichtel_wishes", "wichtel_exclusions". "wichtel_assignments" ist bewusst
// NICHT unterstuetzt - from() wirft, wenn der Code diese Tabelle je anfasst
// (siehe serviceFromCallsMock-Pruefung weiter unten).
const serviceFromCallsMock = vi.fn();

const serviceGroupsInsertMock = vi.fn();
const serviceGroupsInsertSelectMock = vi.fn();
const serviceGroupsInsertSingleResultMock = vi.fn();
// drawGroup: atomare Sperre, gleiches Muster wie claimParticipant
// (wichteln-public.ts) - is("drawn_at", null) im selben Update wie der
// eq()-Filter.
const serviceGroupsUpdateMock = vi.fn();
const serviceGroupsUpdateEqMock = vi.fn();
const serviceGroupsUpdateIsMock = vi.fn();
const serviceGroupsUpdateSelectMock = vi.fn();
const serviceGroupsUpdateSingleResultMock = vi.fn();
// drawGroup: kompensierende Rueckgaengig-Machung der Sperre, falls der
// Insert in wichtel_assignments nach erfolgreicher Sperre fehlschlaegt -
// zweiter, von der atomaren Sperre unabhaengiger .update().eq("id",...)-Call,
// der stattdessen mit .eq("drawn_at", <Zeitstempel>) statt .is(...) endet.
const serviceGroupsRollbackEqMock = vi.fn();
const serviceGroupsRollbackResultMock = vi.fn();

const participantsSelectMock = vi.fn();
const participantsSelectEqMock = vi.fn();
const participantsListResultMock = vi.fn();
const participantsInsertMock = vi.fn();
const participantsInsertResultMock = vi.fn();
const participantsDeleteMock = vi.fn();
const participantsDeleteEqIdMock = vi.fn();
const participantsDeleteEqGroupMock = vi.fn();
const participantsDeleteResultMock = vi.fn();
// resetParticipantAccess: setzt claim_token/claimed_at zurueck - bewusst
// KEIN .select() im Mock-Rueckgabewert, damit ein versehentliches Zurueck-
// geben des alten claim_token im Produktionscode gar nicht erst moeglich
// waere (die Mock-Kette bietet es nicht an).
const participantsUpdateMock = vi.fn();
const participantsUpdateEqIdMock = vi.fn();
const participantsUpdateEqGroupMock = vi.fn();
const participantsUpdateResultMock = vi.fn();

const wishesSelectMock = vi.fn();
const wishesInMock = vi.fn();
const wishesListResultMock = vi.fn();

const exclusionsSelectMock = vi.fn();
const exclusionsSelectEqMock = vi.fn();
const exclusionsListResultMock = vi.fn();
const exclusionsInsertMock = vi.fn();
const exclusionsInsertResultMock = vi.fn();
const exclusionsDeleteMock = vi.fn();
const exclusionsDeleteEqIdMock = vi.fn();
const exclusionsDeleteEqGroupMock = vi.fn();
const exclusionsDeleteResultMock = vi.fn();

// wichtel_assignments: NUR Insert unterstuetzt - kein select/update/delete
// in dieser Mock-Kette. drawGroup darf diese Tabelle ausschliesslich
// schreibend anfassen (siehe Sicherheits-Kommentar oben in
// wichteln-admin.ts); jeder Lesezugriff darauf wuerde hier mit einem
// TypeError auffliegen, nicht nur mit einer falschen Erwartung.
const assignmentsInsertMock = vi.fn();
const assignmentsInsertResultMock = vi.fn();
// Einzige lesende Ausnahme: resetParticipantAccess prueft, OB es schon
// Zuordnungen gibt - ausschliesslich als Anzahl (head: true). Die Mock-Kette
// wirft bei jedem select ohne head: true, liefert also nie Zeilen.
const assignmentsCountEqMock = vi.fn();
const assignmentsCountResultMock = vi.fn();

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      serviceFromCallsMock(table);
      if (table === "wichtel_groups") {
        return {
          insert: (values: unknown) => {
            serviceGroupsInsertMock(values);
            return {
              select: (columns: string) => {
                serviceGroupsInsertSelectMock(columns);
                return {
                  single: () => Promise.resolve(serviceGroupsInsertSingleResultMock()),
                };
              },
            };
          },
          update: (values: unknown) => {
            serviceGroupsUpdateMock(values);
            return {
              eq: (column: string, value: unknown) => {
                serviceGroupsUpdateEqMock(column, value);
                return {
                  is: (column2: string, value2: unknown) => {
                    serviceGroupsUpdateIsMock(column2, value2);
                    return {
                      select: (columns: string) => {
                        serviceGroupsUpdateSelectMock(columns);
                        return {
                          single: () =>
                            Promise.resolve(serviceGroupsUpdateSingleResultMock()),
                        };
                      },
                    };
                  },
                  // Kompensierende Rueckgaengig-Machung der Sperre nach
                  // einem fehlgeschlagenen wichtel_assignments-Insert
                  // (siehe drawGroup): eigener Zweig neben .is(...), weil es
                  // sich um einen zweiten, unabhaengigen .update()-Aufruf
                  // handelt, nicht um eine Fortsetzung der Lese-Kette oben.
                  eq: (column2: string, value2: unknown) => {
                    serviceGroupsRollbackEqMock(column2, value2);
                    return Promise.resolve(serviceGroupsRollbackResultMock());
                  },
                };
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
              eq: (column: string, value: unknown) => {
                participantsSelectEqMock(column, value);
                return Promise.resolve(participantsListResultMock());
              },
            };
          },
          insert: (values: unknown) => {
            participantsInsertMock(values);
            return Promise.resolve(participantsInsertResultMock());
          },
          delete: () => {
            participantsDeleteMock();
            return {
              eq: (column: string, value: unknown) => {
                participantsDeleteEqIdMock(column, value);
                return {
                  eq: (column2: string, value2: unknown) => {
                    participantsDeleteEqGroupMock(column2, value2);
                    return Promise.resolve(participantsDeleteResultMock());
                  },
                };
              },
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
                    return Promise.resolve(participantsUpdateResultMock());
                  },
                };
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
              in: (column: string, values: unknown) => {
                wishesInMock(column, values);
                return Promise.resolve(wishesListResultMock());
              },
            };
          },
        };
      }
      if (table === "wichtel_exclusions") {
        return {
          select: (columns: string) => {
            exclusionsSelectMock(columns);
            return {
              eq: (column: string, value: unknown) => {
                exclusionsSelectEqMock(column, value);
                return Promise.resolve(exclusionsListResultMock());
              },
            };
          },
          insert: (values: unknown) => {
            exclusionsInsertMock(values);
            return Promise.resolve(exclusionsInsertResultMock());
          },
          delete: () => {
            exclusionsDeleteMock();
            return {
              eq: (column: string, value: unknown) => {
                exclusionsDeleteEqIdMock(column, value);
                return {
                  eq: (column2: string, value2: unknown) => {
                    exclusionsDeleteEqGroupMock(column2, value2);
                    return Promise.resolve(exclusionsDeleteResultMock());
                  },
                };
              },
            };
          },
        };
      }
      if (table === "wichtel_assignments") {
        return {
          insert: (values: unknown) => {
            assignmentsInsertMock(values);
            return Promise.resolve(assignmentsInsertResultMock());
          },
          select: (_columns: string, options?: { count?: string; head?: boolean }) => {
            if (options?.head !== true) {
              throw new Error("wichtel_assignments darf nur als Anzahl (head: true) gelesen werden");
            }
            return {
              eq: (column: string, value: unknown) => {
                assignmentsCountEqMock(column, value);
                return Promise.resolve(assignmentsCountResultMock());
              },
            };
          },
        };
      }
      throw new Error(`Unerwartete Tabelle (Service-Client) in Test: ${table}`);
    },
  }),
}));

const {
  createGroup,
  listGroups,
  getGroupProgress,
  addParticipant,
  removeParticipant,
  addExclusion,
  removeExclusion,
  drawGroup,
  resetParticipantAccess,
  deleteGroup,
} = await import("./wichteln-admin");

function authResult(overrides: Record<string, unknown> = {}) {
  return { supabase: authSupabase, user: { id: "user-1" }, ...overrides };
}

function groupFormData(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

function resetAllMocks() {
  revalidatePathMock.mockClear();
  redirectMock.mockClear();
  requireUserMock.mockReset();
  authGroupsSelectMock.mockClear();
  authGroupsEqMock.mockClear();
  authGroupsSingleResultMock.mockReset();
  authGroupsOrderMock.mockClear();
  authGroupsListResultMock.mockReset();
  authGroupsDeleteMock.mockClear();
  authGroupsDeleteEqMock.mockClear();
  authGroupsDeleteSelectMock.mockClear();
  authGroupsDeleteSingleResultMock.mockReset();
  serviceFromCallsMock.mockClear();
  serviceGroupsInsertMock.mockClear();
  serviceGroupsInsertSelectMock.mockClear();
  serviceGroupsInsertSingleResultMock.mockReset();
  serviceGroupsUpdateMock.mockClear();
  serviceGroupsUpdateEqMock.mockClear();
  serviceGroupsUpdateIsMock.mockClear();
  serviceGroupsUpdateSelectMock.mockClear();
  serviceGroupsUpdateSingleResultMock.mockReset();
  serviceGroupsRollbackEqMock.mockClear();
  serviceGroupsRollbackResultMock.mockReset();
  participantsSelectMock.mockClear();
  participantsSelectEqMock.mockClear();
  participantsListResultMock.mockReset();
  participantsInsertMock.mockClear();
  participantsInsertResultMock.mockReset();
  participantsDeleteMock.mockClear();
  participantsDeleteEqIdMock.mockClear();
  participantsDeleteEqGroupMock.mockClear();
  participantsDeleteResultMock.mockReset();
  participantsUpdateMock.mockClear();
  participantsUpdateEqIdMock.mockClear();
  participantsUpdateEqGroupMock.mockClear();
  participantsUpdateResultMock.mockReset();
  wishesSelectMock.mockClear();
  wishesInMock.mockClear();
  wishesListResultMock.mockReset();
  exclusionsSelectMock.mockClear();
  exclusionsSelectEqMock.mockClear();
  exclusionsListResultMock.mockReset();
  exclusionsInsertMock.mockClear();
  exclusionsInsertResultMock.mockReset();
  exclusionsDeleteMock.mockClear();
  exclusionsDeleteEqIdMock.mockClear();
  exclusionsDeleteEqGroupMock.mockClear();
  exclusionsDeleteResultMock.mockReset();
  assignmentsInsertMock.mockClear();
  assignmentsInsertResultMock.mockReset();
  assignmentsCountEqMock.mockClear();
  assignmentsCountResultMock.mockReset();
  assignmentsCountResultMock.mockReturnValue({ count: 0, error: null });
  drawAssignmentsMock.mockReset();
}

describe("createGroup", () => {
  beforeEach(resetAllMocks);

  it("lehnt einen leeren Namen ab, ohne die DB anzufassen", async () => {
    const result = await createGroup(
      undefined,
      groupFormData({
        name: "",
        budget: "",
        eventDate: "",
        participantNames: "Anna\nBen",
      }),
    );

    expect(result?.error).toBeTruthy();
    expect(requireUserMock).not.toHaveBeenCalled();
    expect(serviceFromCallsMock).not.toHaveBeenCalled();
  });

  it(
    "lehnt doppelte Teilnehmernamen (Groß/Kleinschreibung ignorierend, getrimmt) " +
      "ab, bevor irgendein Insert passiert",
    async () => {
      const result = await createGroup(
        undefined,
        groupFormData({
          name: "Büro-Wichteln",
          budget: "",
          eventDate: "",
          participantNames: " Anna \nanna\nBen",
        }),
      );

      expect(result?.error).toBeTruthy();
      expect(requireUserMock).not.toHaveBeenCalled();
      expect(serviceFromCallsMock).not.toHaveBeenCalled();
    },
  );

  it("legt Gruppe + Teilnehmer an und redirectet auf die Detailseite", async () => {
    requireUserMock.mockResolvedValue(authResult());
    serviceGroupsInsertSingleResultMock.mockResolvedValue({
      data: { id: "group-1" },
      error: null,
    });
    participantsInsertResultMock.mockResolvedValue({ error: null });

    const result = await createGroup(
      undefined,
      groupFormData({
        name: "Büro-Wichteln",
        budget: "ca. 20 €",
        eventDate: "2026-12-24",
        // Leerzeilen und umgebende Leerzeichen muessen verworfen/getrimmt werden.
        participantNames: " Anna \n\nBen \n",
      }),
    );

    expect(serviceGroupsInsertMock).toHaveBeenCalledWith({
      user_id: "user-1",
      name: "Büro-Wichteln",
      budget: "ca. 20 €",
      event_date: "2026-12-24",
    });
    expect(participantsInsertMock).toHaveBeenCalledWith([
      { group_id: "group-1", name: "Anna" },
      { group_id: "group-1", name: "Ben" },
    ]);
    expect(redirectMock).toHaveBeenCalledWith("/dashboard/wichteln/group-1");
    expect(result).toBeUndefined();
  });

  it("gibt den DB-Fehler beim Gruppen-Insert zurück, ohne Teilnehmer einzufügen", async () => {
    requireUserMock.mockResolvedValue(authResult());
    serviceGroupsInsertSingleResultMock.mockResolvedValue({
      data: null,
      error: { message: "db down" },
    });

    const result = await createGroup(
      undefined,
      groupFormData({
        name: "Büro-Wichteln",
        budget: "",
        eventDate: "",
        participantNames: "Anna",
      }),
    );

    expect(result?.error).toBeTruthy();
    expect(participantsInsertMock).not.toHaveBeenCalled();
    expect(redirectMock).not.toHaveBeenCalled();
  });
});

describe("listGroups", () => {
  beforeEach(resetAllMocks);

  it("liefert die eigenen Gruppen inkl. drawnAt über den authentifizierten Client", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsListResultMock.mockResolvedValue({
      data: [
        { id: "g-1", name: "Büro", drawn_at: null },
        { id: "g-2", name: "Familie", drawn_at: "2026-12-01T00:00:00Z" },
      ],
      error: null,
    });

    const result = await listGroups();

    expect(result).toEqual([
      { id: "g-1", name: "Büro", drawnAt: null },
      { id: "g-2", name: "Familie", drawnAt: "2026-12-01T00:00:00Z" },
    ]);
    // Liest ueber den normalen, authentifizierten Client (RLS filtert
    // automatisch auf user_id) - nie ueber den Service-Client.
    expect(serviceFromCallsMock).not.toHaveBeenCalled();
  });
});

describe("getGroupProgress", () => {
  beforeEach(resetAllMocks);

  it(
    "gibt null zurück, wenn die Gruppe nicht der aufrufenden user_id gehört " +
      "(RLS-Select liefert nichts)",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({ data: null, error: null });

      const result = await getGroupProgress("group-fremd");

      expect(result).toBeNull();
      expect(authGroupsEqMock).toHaveBeenCalledWith("id", "group-fremd");
      // Ohne bestaetigte Zugehoerigkeit darf der Service-Client gar nicht
      // erst angefasst werden.
      expect(serviceFromCallsMock).not.toHaveBeenCalled();
    },
  );

  it(
    "claimed = (claim_token !== null) pro Teilnehmer:in inkl. wishCount, " +
      "claim_token selbst taucht nie als Rohwert im Rückgabewert auf",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: {
          id: "group-1",
          name: "Büro-Wichteln",
          budget: "20 €",
          event_date: "2026-12-24",
          invite_token: "invite-xyz",
          drawn_at: null,
        },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({
        data: [
          { id: "p-1", name: "Anna", claim_token: "geheimer-token-abc" },
          { id: "p-2", name: "Ben", claim_token: null },
        ],
        error: null,
      });
      wishesListResultMock.mockResolvedValue({
        data: [
          { participant_id: "p-1" },
          { participant_id: "p-1" },
          { participant_id: "p-2" },
        ],
        error: null,
      });
      exclusionsListResultMock.mockResolvedValue({ data: [], error: null });

      const result = await getGroupProgress("group-1");

      expect(result?.participants).toEqual([
        { id: "p-1", name: "Anna", claimed: true, wishCount: 2 },
        { id: "p-2", name: "Ben", claimed: false, wishCount: 1 },
      ]);
      const serialized = JSON.stringify(result);
      expect(serialized).not.toContain("geheimer-token-abc");
      // Die Wunschzahl-Abfrage muss auf die participant_ids DIESER Gruppe
      // eingeschränkt sein (nicht unbegrenzt über alle Gruppen laufen) -
      // sonst würde dieser Test auch bei einer global ungefilterten Abfrage
      // noch grün bleiben.
      expect(wishesInMock).toHaveBeenCalledWith("participant_id", ["p-1", "p-2"]);
    },
  );

  it("fragt zu keinem Zeitpunkt die Tabelle wichtel_assignments ab", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({
      data: {
        id: "group-1",
        name: "X",
        budget: null,
        event_date: null,
        invite_token: "t",
        drawn_at: null,
      },
      error: null,
    });
    participantsListResultMock.mockResolvedValue({ data: [], error: null });
    exclusionsListResultMock.mockResolvedValue({ data: [], error: null });

    await getGroupProgress("group-1");

    expect(serviceFromCallsMock).not.toHaveBeenCalledWith("wichtel_assignments");
  });

  it(
    "überspringt die Wunschzahl-Abfrage ganz, wenn die Gruppe keine " +
      "Teilnehmer:innen hat (kein leeres .in([]))",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: {
          id: "group-1",
          name: "X",
          budget: null,
          event_date: null,
          invite_token: "t",
          drawn_at: null,
        },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({ data: [], error: null });
      exclusionsListResultMock.mockResolvedValue({ data: [], error: null });

      const result = await getGroupProgress("group-1");

      expect(result?.participants).toEqual([]);
      expect(wishesSelectMock).not.toHaveBeenCalled();
      expect(wishesInMock).not.toHaveBeenCalled();
    },
  );

  it("liefert die bestehenden Ausschlusspaare der Gruppe mit", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({
      data: {
        id: "group-1",
        name: "X",
        budget: null,
        event_date: null,
        invite_token: "t",
        drawn_at: null,
      },
      error: null,
    });
    participantsListResultMock.mockResolvedValue({ data: [], error: null });
    wishesListResultMock.mockResolvedValue({ data: [], error: null });
    exclusionsListResultMock.mockResolvedValue({
      data: [{ id: "ex-1", participant_a_id: "p-1", participant_b_id: "p-2" }],
      error: null,
    });

    const result = await getGroupProgress("group-1");

    expect(result?.exclusions).toEqual([
      { id: "ex-1", participantAId: "p-1", participantBId: "p-2" },
    ]);
    expect(exclusionsSelectEqMock).toHaveBeenCalledWith("group_id", "group-1");
  });
});

describe("addParticipant", () => {
  beforeEach(resetAllMocks);

  it("lehnt eine fremde Gruppe ab, ohne den Service-Client anzufassen", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({ data: null, error: null });

    const result = await addParticipant("group-fremd", "Anna");

    expect(result?.error).toBeTruthy();
    expect(serviceFromCallsMock).not.toHaveBeenCalled();
  });

  it("lehnt einen bei dieser Gruppe schon vorhandenen Namen ab", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({
      data: { id: "group-1", drawn_at: null },
      error: null,
    });
    participantsListResultMock.mockResolvedValue({
      data: [{ id: "p-1", name: "Anna" }],
      error: null,
    });

    const result = await addParticipant("group-1", " anna ");

    expect(result?.error).toBeTruthy();
    expect(participantsInsertMock).not.toHaveBeenCalled();
  });

  it("legt bei neuem Namen die Teilnehmer:in an und validiert die Gruppenseite neu", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({
      data: { id: "group-1", drawn_at: null },
      error: null,
    });
    participantsListResultMock.mockResolvedValue({
      data: [{ id: "p-1", name: "Anna" }],
      error: null,
    });
    participantsInsertResultMock.mockResolvedValue({ error: null });

    const result = await addParticipant("group-1", "Ben");

    expect(result).toBeUndefined();
    expect(participantsInsertMock).toHaveBeenCalledWith({
      group_id: "group-1",
      name: "Ben",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/dashboard/wichteln/group-1",
      undefined,
    );
  });

  it(
    "lehnt das Hinzufügen ab, sobald die Gruppe ausgelost ist (drawn_at gesetzt), " +
      "ohne den Service-Client anzufassen",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: "2026-12-01T00:00:00Z" },
        error: null,
      });

      const result = await addParticipant("group-1", "Ben");

      expect(result?.error).toBeTruthy();
      expect(serviceFromCallsMock).not.toHaveBeenCalled();
    },
  );
});

describe("removeParticipant", () => {
  beforeEach(resetAllMocks);

  it("lehnt eine fremde Gruppe ab, ohne den Service-Client anzufassen", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({ data: null, error: null });

    const result = await removeParticipant("group-fremd", "p-1");

    expect(result?.error).toBeTruthy();
    expect(serviceFromCallsMock).not.toHaveBeenCalled();
  });

  it("funktioniert für bereits bestätigte Teilnehmer:innen genauso wie für unbestätigte", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({
      data: { id: "group-1", drawn_at: null },
      error: null,
    });
    participantsDeleteResultMock.mockResolvedValue({ error: null });

    const claimedResult = await removeParticipant("group-1", "p-claimed");
    const unclaimedResult = await removeParticipant("group-1", "p-unclaimed");

    expect(claimedResult).toBeUndefined();
    expect(unclaimedResult).toBeUndefined();
    expect(participantsDeleteEqIdMock).toHaveBeenNthCalledWith(1, "id", "p-claimed");
    expect(participantsDeleteEqIdMock).toHaveBeenNthCalledWith(2, "id", "p-unclaimed");
    expect(participantsDeleteEqGroupMock).toHaveBeenCalledWith("group_id", "group-1");
    // removeParticipant fragt claim_token an keiner Stelle ab - loescht
    // unabhaengig vom Bestaetigungs-Status ueber denselben Pfad.
    expect(participantsSelectMock).not.toHaveBeenCalled();
  });

  it(
    "lehnt das Entfernen ab, sobald die Gruppe ausgelost ist (drawn_at gesetzt), " +
      "ohne den Service-Client anzufassen - sonst würde die wichtel_assignments-Zeile " +
      "dieser Person per on-delete-cascade stillschweigend mitgelöscht",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: "2026-12-01T00:00:00Z" },
        error: null,
      });

      const result = await removeParticipant("group-1", "p-1");

      expect(result?.error).toBeTruthy();
      expect(serviceFromCallsMock).not.toHaveBeenCalled();
    },
  );
});

describe("addExclusion", () => {
  beforeEach(resetAllMocks);

  it("lehnt eine fremde Gruppe ab, ohne den Service-Client anzufassen", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({ data: null, error: null });

    const result = await addExclusion("group-fremd", "p-1", "p-2");

    expect(result?.error).toBeTruthy();
    expect(serviceFromCallsMock).not.toHaveBeenCalled();
  });

  it(
    "lehnt ein Paar ab, bei dem beide IDs gleich sind, ohne den Service-Client " +
      "anzufassen",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });

      const result = await addExclusion("group-1", "p-1", "p-1");

      expect(result?.error).toBeTruthy();
      expect(serviceFromCallsMock).not.toHaveBeenCalled();
    },
  );

  it(
    "lehnt neue Ausschlüsse ab, sobald die Gruppe ausgelost ist (drawn_at gesetzt), " +
      "ohne den Service-Client anzufassen",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: "2026-12-01T00:00:00Z" },
        error: null,
      });

      const result = await addExclusion("group-1", "p-1", "p-2");

      expect(result?.error).toBeTruthy();
      expect(serviceFromCallsMock).not.toHaveBeenCalled();
    },
  );

  it(
    "lehnt ein Duplikat ab, das schon in der jeweils anderen Richtung besteht " +
      "(B,A statt A,B), ohne einen zweiten Insert für dasselbe Paar",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      exclusionsListResultMock.mockResolvedValue({
        data: [{ id: "ex-1", participant_a_id: "p-2", participant_b_id: "p-1" }],
        error: null,
      });

      const result = await addExclusion("group-1", "p-1", "p-2");

      expect(result?.error).toBeTruthy();
      expect(exclusionsInsertMock).not.toHaveBeenCalled();
    },
  );

  it("legt einen neuen Ausschluss an, wenn noch kein Duplikat (in beide Richtungen) besteht", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({
      data: { id: "group-1", drawn_at: null },
      error: null,
    });
    exclusionsListResultMock.mockResolvedValue({
      data: [{ id: "ex-1", participant_a_id: "p-3", participant_b_id: "p-4" }],
      error: null,
    });
    exclusionsInsertResultMock.mockResolvedValue({ error: null });

    const result = await addExclusion("group-1", "p-1", "p-2");

    expect(result).toBeUndefined();
    expect(exclusionsInsertMock).toHaveBeenCalledWith({
      group_id: "group-1",
      participant_a_id: "p-1",
      participant_b_id: "p-2",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/dashboard/wichteln/group-1",
      undefined,
    );
  });
});

describe("removeExclusion", () => {
  beforeEach(resetAllMocks);

  it("lehnt eine fremde Gruppe ab, ohne den Service-Client anzufassen", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({ data: null, error: null });

    const result = await removeExclusion("group-fremd", "ex-1");

    expect(result?.error).toBeTruthy();
    expect(serviceFromCallsMock).not.toHaveBeenCalled();
  });

  it(
    "lehnt das Entfernen ab, sobald die Gruppe ausgelost ist (drawn_at gesetzt), " +
      "ohne den Service-Client anzufassen",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: "2026-12-01T00:00:00Z" },
        error: null,
      });

      const result = await removeExclusion("group-1", "ex-1");

      expect(result?.error).toBeTruthy();
      expect(serviceFromCallsMock).not.toHaveBeenCalled();
    },
  );

  it("entfernt einen bestehenden Ausschluss und validiert die Gruppenseite neu", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({
      data: { id: "group-1", drawn_at: null },
      error: null,
    });
    exclusionsDeleteResultMock.mockResolvedValue({ error: null });

    const result = await removeExclusion("group-1", "ex-1");

    expect(result).toBeUndefined();
    expect(exclusionsDeleteEqIdMock).toHaveBeenCalledWith("id", "ex-1");
    expect(exclusionsDeleteEqGroupMock).toHaveBeenCalledWith("group_id", "group-1");
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/dashboard/wichteln/group-1",
      undefined,
    );
  });
});

describe("drawGroup", () => {
  beforeEach(resetAllMocks);

  it("lehnt eine fremde Gruppe ab, ohne den Service-Client anzufassen", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({ data: null, error: null });

    const result = await drawGroup("group-fremd");

    expect(result?.error).toBeTruthy();
    expect(serviceFromCallsMock).not.toHaveBeenCalled();
  });

  it(
    "lehnt ab, wenn die Gruppe schon ausgelost ist (drawn_at gesetzt), ohne den " +
      "Service-Client anzufassen",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: "2026-12-01T00:00:00Z" },
        error: null,
      });

      const result = await drawGroup("group-1");

      expect(result?.error).toBeTruthy();
      expect(serviceFromCallsMock).not.toHaveBeenCalled();
    },
  );

  it(
    "lehnt ab, wenn weniger als 3 Teilnehmer:innen bestätigt haben, ohne " +
      "drawAssignments aufzurufen",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({
        data: [
          { id: "p-1", claim_token: "token-1" },
          { id: "p-2", claim_token: null },
        ],
        error: null,
      });

      const result = await drawGroup("group-1");

      expect(result?.error).toBeTruthy();
      expect(drawAssignmentsMock).not.toHaveBeenCalled();
      expect(serviceGroupsUpdateMock).not.toHaveBeenCalled();
    },
  );

  it(
    "gibt die Fehlermeldung aus drawAssignments() weiter, wenn null zurückkommt " +
      "(Ausschlüsse unlösbar), ohne drawn_at zu setzen",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({
        data: [
          { id: "p-1", claim_token: "t-1" },
          { id: "p-2", claim_token: "t-2" },
          { id: "p-3", claim_token: "t-3" },
        ],
        error: null,
      });
      exclusionsListResultMock.mockResolvedValue({ data: [], error: null });
      drawAssignmentsMock.mockReturnValue(null);

      const result = await drawGroup("group-1");

      expect(result?.error).toBeTruthy();
      expect(serviceGroupsUpdateMock).not.toHaveBeenCalled();
      expect(assignmentsInsertMock).not.toHaveBeenCalled();
    },
  );

  it(
    "erklärt bei genau 3 Teilnehmenden mit Ausschluss, dass das nie lösbar ist (#271)",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({
        data: [
          { id: "p-1", claim_token: "t-1" },
          { id: "p-2", claim_token: "t-2" },
          { id: "p-3", claim_token: "t-3" },
        ],
        error: null,
      });
      exclusionsListResultMock.mockResolvedValue({
        data: [{ id: "e-1", participant_a_id: "p-1", participant_b_id: "p-2" }],
        error: null,
      });
      drawAssignmentsMock.mockReturnValue(null);

      const result = await drawGroup("group-1");

      expect(result?.error).toMatch(/genau 3/);
      expect(result?.error).toMatch(/Ausschluss/);
      expect(serviceGroupsUpdateMock).not.toHaveBeenCalled();
    },
  );

  it(
    "lehnt ab, wenn die atomare Sperre keinen Treffer liefert (Doppelklick/Race), " +
      "ohne einen Insert in wichtel_assignments",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({
        data: [
          { id: "p-1", claim_token: "t-1" },
          { id: "p-2", claim_token: "t-2" },
          { id: "p-3", claim_token: "t-3" },
        ],
        error: null,
      });
      exclusionsListResultMock.mockResolvedValue({ data: [], error: null });
      drawAssignmentsMock.mockReturnValue([
        { giverId: "p-1", receiverId: "p-2" },
        { giverId: "p-2", receiverId: "p-3" },
        { giverId: "p-3", receiverId: "p-1" },
      ]);
      serviceGroupsUpdateSingleResultMock.mockResolvedValue({ data: null, error: null });

      const result = await drawGroup("group-1");

      expect(result?.error).toBeTruthy();
      expect(assignmentsInsertMock).not.toHaveBeenCalled();
    },
  );

  it(
    "setzt bei Erfolg drawn_at (atomar) und legt alle Zeilen in " +
      "wichtel_assignments an",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({
        data: [
          { id: "p-1", claim_token: "t-1" },
          { id: "p-2", claim_token: "t-2" },
          { id: "p-3", claim_token: "t-3" },
        ],
        error: null,
      });
      exclusionsListResultMock.mockResolvedValue({ data: [], error: null });
      drawAssignmentsMock.mockReturnValue([
        { giverId: "p-1", receiverId: "p-2" },
        { giverId: "p-2", receiverId: "p-3" },
        { giverId: "p-3", receiverId: "p-1" },
      ]);
      serviceGroupsUpdateSingleResultMock.mockResolvedValue({
        data: { id: "group-1" },
        error: null,
      });
      assignmentsInsertResultMock.mockResolvedValue({ error: null });

      const result = await drawGroup("group-1");

      expect(result).toEqual({ success: true });
      expect(serviceGroupsUpdateMock).toHaveBeenCalledWith(
        expect.objectContaining({ drawn_at: expect.any(String) }),
      );
      expect(serviceGroupsUpdateEqMock).toHaveBeenCalledWith("id", "group-1");
      expect(serviceGroupsUpdateIsMock).toHaveBeenCalledWith("drawn_at", null);
      expect(assignmentsInsertMock).toHaveBeenCalledWith([
        { group_id: "group-1", giver_id: "p-1", receiver_id: "p-2" },
        { group_id: "group-1", giver_id: "p-2", receiver_id: "p-3" },
        { group_id: "group-1", giver_id: "p-3", receiver_id: "p-1" },
      ]);
      expect(revalidatePathMock).toHaveBeenCalledWith(
        "/dashboard/wichteln/group-1",
        undefined,
      );
    },
  );

  it(
    "gibt den Fehler der Ausschlüsse-Abfrage zurück, BEVOR drawAssignments, die " +
      "Sperre oder ein Insert versucht werden (sonst würde mit einer leeren " +
      "Ausschlussliste gelost)",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({
        data: [
          { id: "p-1", claim_token: "t-1" },
          { id: "p-2", claim_token: "t-2" },
          { id: "p-3", claim_token: "t-3" },
        ],
        error: null,
      });
      exclusionsListResultMock.mockResolvedValue({
        data: null,
        error: { message: "exclusions down" },
      });

      const result = await drawGroup("group-1");

      expect(result?.error).toBeTruthy();
      expect(drawAssignmentsMock).not.toHaveBeenCalled();
      expect(serviceGroupsUpdateMock).not.toHaveBeenCalled();
      expect(assignmentsInsertMock).not.toHaveBeenCalled();
    },
  );

  it(
    "macht die Sperre rückgängig (drawn_at zurück auf null, gescoped auf den " +
      "exakten Zeitstempel), wenn der Insert in wichtel_assignments nach " +
      "erfolgreicher Sperre fehlschlägt, und gibt trotzdem den ursprünglichen " +
      "Fehler zurück",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsListResultMock.mockResolvedValue({
        data: [
          { id: "p-1", claim_token: "t-1" },
          { id: "p-2", claim_token: "t-2" },
          { id: "p-3", claim_token: "t-3" },
        ],
        error: null,
      });
      exclusionsListResultMock.mockResolvedValue({ data: [], error: null });
      drawAssignmentsMock.mockReturnValue([
        { giverId: "p-1", receiverId: "p-2" },
        { giverId: "p-2", receiverId: "p-3" },
        { giverId: "p-3", receiverId: "p-1" },
      ]);
      serviceGroupsUpdateSingleResultMock.mockResolvedValue({
        data: { id: "group-1" },
        error: null,
      });
      assignmentsInsertResultMock.mockResolvedValue({
        error: { message: "fk violation" },
      });
      serviceGroupsRollbackResultMock.mockResolvedValue({ error: null });

      const result = await drawGroup("group-1");

      expect(result?.error).toBe("Das hat nicht geklappt. Bitte versuche es erneut.");
      // Erster update()-Aufruf ist die Sperre selbst (drawn_at: <Zeitstempel>).
      const lockTimestamp = serviceGroupsUpdateMock.mock.calls[0][0].drawn_at;
      expect(typeof lockTimestamp).toBe("string");
      // Zweiter update()-Aufruf ist die kompensierende Rueckgaengig-Machung.
      expect(serviceGroupsUpdateMock).toHaveBeenNthCalledWith(2, { drawn_at: null });
      expect(serviceGroupsRollbackEqMock).toHaveBeenCalledWith(
        "drawn_at",
        lockTimestamp,
      );
    },
  );
});

describe("resetParticipantAccess", () => {
  beforeEach(resetAllMocks);

  it("lehnt eine fremde Gruppe ab, ohne den Service-Client anzufassen", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({ data: null, error: null });

    const result = await resetParticipantAccess("group-fremd", "p-1");

    expect(result?.error).toBeTruthy();
    expect(serviceFromCallsMock).not.toHaveBeenCalled();
  });

  it(
    "setzt claim_token und claimed_at auf null (kein select des alten Werts), " +
      "lässt wichtel_wishes und eine eventuell vorhandene Zuordnung unangetastet - " +
      "funktioniert VOR dem Losen",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      participantsUpdateResultMock.mockResolvedValue({ error: null });

      const result = await resetParticipantAccess("group-1", "p-1");

      expect(result).toBeUndefined();
      expect(participantsUpdateMock).toHaveBeenCalledWith({
        claim_token: null,
        claimed_at: null,
      });
      expect(participantsUpdateEqIdMock).toHaveBeenCalledWith("id", "p-1");
      expect(participantsUpdateEqGroupMock).toHaveBeenCalledWith("group_id", "group-1");
      // wichtel_wishes wird nicht angefasst (haengt an der stabilen
      // participant_id), wichtel_assignments nur als Existenz-Pruefung fuer
      // genau diese Gruppe (keine Zeilen, siehe Mock).
      expect(serviceFromCallsMock).not.toHaveBeenCalledWith("wichtel_wishes");
      expect(assignmentsCountEqMock).toHaveBeenCalledWith("group_id", "group-1");
      expect(assignmentsInsertMock).not.toHaveBeenCalled();
    },
  );

  it(
    "lehnt das Zurücksetzen ab, wenn es schon Zuordnungen gibt - auch wenn drawn_at " +
      "(z. B. per direktem RLS-Update der Organisator:in) wieder auf null steht",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: null },
        error: null,
      });
      assignmentsCountResultMock.mockReturnValue({ count: 4, error: null });

      const result = await resetParticipantAccess("group-1", "p-1");

      expect(result).toEqual({
        error: "Der Zugang kann nach dem Losen nicht mehr zurückgesetzt werden.",
      });
      expect(participantsUpdateMock).not.toHaveBeenCalled();
    },
  );

  it("lehnt das Zurücksetzen ab, wenn die Zuordnungs-Prüfung fehlschlägt (im Zweifel sperren)", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsSingleResultMock.mockResolvedValue({
      data: { id: "group-1", drawn_at: null },
      error: null,
    });
    assignmentsCountResultMock.mockReturnValue({ count: null, error: { message: "boom" } });

    const result = await resetParticipantAccess("group-1", "p-1");

    expect(result?.error).toBeTruthy();
    expect(participantsUpdateMock).not.toHaveBeenCalled();
  });

  it(
    "lehnt das Zurücksetzen NACH dem Losen (drawn_at gesetzt) ab, ohne den Service-Client anzufassen - " +
      "sonst könnte die Organisator:in den Namen selbst neu bestätigen und die fremde Zuordnung lesen",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsSingleResultMock.mockResolvedValue({
        data: { id: "group-1", drawn_at: "2026-12-01T00:00:00Z" },
        error: null,
      });
      participantsUpdateResultMock.mockResolvedValue({ error: null });

      const result = await resetParticipantAccess("group-1", "p-1");

      expect(result).toEqual({
        error: "Der Zugang kann nach dem Losen nicht mehr zurückgesetzt werden.",
      });
      expect(serviceFromCallsMock).not.toHaveBeenCalled();
      expect(participantsUpdateMock).not.toHaveBeenCalled();
      expect(revalidatePathMock).not.toHaveBeenCalled();
    },
  );
});

describe("deleteGroup", () => {
  beforeEach(resetAllMocks);

  it(
    "lehnt eine fremde groupId ab (RLS liefert keine Zeile), ohne zu " +
      "redirecten",
    async () => {
      requireUserMock.mockResolvedValue(authResult());
      authGroupsDeleteSingleResultMock.mockResolvedValue({ data: null, error: null });

      await deleteGroup("group-fremd");

      expect(redirectMock).not.toHaveBeenCalled();
    },
  );

  it("löscht die eigene Gruppe und redirectet auf die Übersicht", async () => {
    requireUserMock.mockResolvedValue(authResult());
    authGroupsDeleteSingleResultMock.mockResolvedValue({
      data: { id: "group-1" },
      error: null,
    });

    await deleteGroup("group-1");

    expect(authGroupsDeleteEqMock).toHaveBeenCalledWith("id", "group-1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard/wichteln", undefined);
    expect(redirectMock).toHaveBeenCalledWith("/dashboard/wichteln");
  });
});
