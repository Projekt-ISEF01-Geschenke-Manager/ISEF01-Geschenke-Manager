import { describe, it, expect, vi, beforeEach } from "vitest";

// Seite + echtes getGroupForJoin (wichteln-public.ts), nur Service-Client
// und Cookies gemockt - so wird die tatsaechliche Pruefung "gehoert der
// Cookie-Token noch zu dieser Gruppe?" mitgetestet, nicht nur ein Mock davon.

const notFoundMock = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
const redirectMock = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT:${path}`);
});
vi.mock("next/navigation", () => ({
  notFound: notFoundMock,
  redirect: redirectMock,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/rate-limit", () => ({
  checkAndRecordAttempt: vi.fn(),
  releaseAttempt: vi.fn(),
  RATE_LIMIT_MESSAGE: "Zu viele Versuche.",
}));

const cookieGetMock = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: cookieGetMock, set: vi.fn() }),
}));

const groupSingleMock = vi.fn();
const participantsListMock = vi.fn();

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      if (table === "wichtel_groups") {
        return { select: () => ({ eq: () => ({ single: groupSingleMock }) }) };
      }
      if (table === "wichtel_participants") {
        return { select: () => ({ eq: () => Promise.resolve(participantsListMock()) }) };
      }
      throw new Error(`Unerwartete Tabelle in Test: ${table}`);
    },
  }),
}));

const { default: WichtelJoinPage } = await import("./page");

function params(inviteToken: string) {
  return Promise.resolve({ inviteToken });
}

describe("WichtelJoinPage", () => {
  beforeEach(() => {
    notFoundMock.mockClear();
    redirectMock.mockClear();
    cookieGetMock.mockReset();
    groupSingleMock.mockReset();
    participantsListMock.mockReset();
    groupSingleMock.mockResolvedValue({
      data: { id: "group-1", name: "Familie", drawn_at: null },
      error: null,
    });
  });

  it("leitet mit einem gültigen Cookie-Token dieser Gruppe zur persönlichen Seite weiter", async () => {
    participantsListMock.mockReturnValue({
      data: [{ id: "p-1", name: "Anna", claim_token: "gueltiger-token" }],
      error: null,
    });
    cookieGetMock.mockReturnValue({ value: "gueltiger-token" });

    await expect(WichtelJoinPage({ params: params("invite-1") })).rejects.toThrow(
      "NEXT_REDIRECT:/wichteln/p/gueltiger-token",
    );
  });

  it("ignoriert einen veralteten Cookie-Token (z. B. nach Zurücksetzen) und zeigt die normale Namensliste", async () => {
    participantsListMock.mockReturnValue({
      data: [{ id: "p-1", name: "Anna", claim_token: null }],
      error: null,
    });
    cookieGetMock.mockReturnValue({ value: "alter-token" });

    const element = await WichtelJoinPage({ params: params("invite-1") });

    expect(redirectMock).not.toHaveBeenCalled();
    expect(notFoundMock).not.toHaveBeenCalled();
    expect(element).toBeTruthy();
  });

  it("leitet nicht weiter, wenn der Cookie-Token zu einer anderen Person gehört als einer dieser Gruppe", async () => {
    participantsListMock.mockReturnValue({
      data: [{ id: "p-1", name: "Anna", claim_token: "token-von-anna" }],
      error: null,
    });
    cookieGetMock.mockReturnValue({ value: "token-aus-anderer-gruppe" });

    await WichtelJoinPage({ params: params("invite-1") });

    expect(redirectMock).not.toHaveBeenCalled();
  });
});
