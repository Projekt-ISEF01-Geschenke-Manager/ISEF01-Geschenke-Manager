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

const participantsSelectMock = vi.fn();
const participantsSelectEqMock = vi.fn();
const participantsListResultMock = vi.fn();
const participantsInsertMock = vi.fn();
const participantsInsertResultMock = vi.fn();
const participantsDeleteMock = vi.fn();
const participantsDeleteEqIdMock = vi.fn();
const participantsDeleteEqGroupMock = vi.fn();
const participantsDeleteResultMock = vi.fn();

const wishesSelectMock = vi.fn();
const wishesInMock = vi.fn();
const wishesListResultMock = vi.fn();

const exclusionsSelectMock = vi.fn();
const exclusionsSelectEqMock = vi.fn();
const exclusionsListResultMock = vi.fn();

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
        };
      }
      throw new Error(`Unerwartete Tabelle (Service-Client) in Test: ${table}`);
    },
  }),
}));

const { createGroup, listGroups, getGroupProgress, addParticipant, removeParticipant } =
  await import("./wichteln-admin");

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
  serviceFromCallsMock.mockClear();
  serviceGroupsInsertMock.mockClear();
  serviceGroupsInsertSelectMock.mockClear();
  serviceGroupsInsertSingleResultMock.mockReset();
  participantsSelectMock.mockClear();
  participantsSelectEqMock.mockClear();
  participantsListResultMock.mockReset();
  participantsInsertMock.mockClear();
  participantsInsertResultMock.mockReset();
  participantsDeleteMock.mockClear();
  participantsDeleteEqIdMock.mockClear();
  participantsDeleteEqGroupMock.mockClear();
  participantsDeleteResultMock.mockReset();
  wishesSelectMock.mockClear();
  wishesInMock.mockClear();
  wishesListResultMock.mockReset();
  exclusionsSelectMock.mockClear();
  exclusionsSelectEqMock.mockClear();
  exclusionsListResultMock.mockReset();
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
