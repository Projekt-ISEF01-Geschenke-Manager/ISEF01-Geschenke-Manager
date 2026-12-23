import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const verifyOtpMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { verifyOtp: verifyOtpMock } }),
}));

const { GET } = await import("./route");

function confirmRequest(query: string) {
  return new NextRequest(`https://gift-wise.de/auth/confirm${query}`);
}

describe("GET /auth/confirm", () => {
  beforeEach(() => {
    verifyOtpMock.mockReset();
  });

  it("leitet nach erfolgreicher Bestätigung ohne next-Parameter zu /dashboard weiter", async () => {
    verifyOtpMock.mockResolvedValue({ error: null });

    const response = await GET(confirmRequest("?token_hash=abc&type=signup"));

    expect(response.headers.get("location")).toBe(
      "https://gift-wise.de/dashboard",
    );
    expect(verifyOtpMock).toHaveBeenCalledTimes(1);
    expect(verifyOtpMock).toHaveBeenCalledWith({
      token_hash: "abc",
      type: "signup",
    });
  });

  it("folgt einem relativen next-Pfad", async () => {
    verifyOtpMock.mockResolvedValue({ error: null });

    const response = await GET(
      confirmRequest(
        "?token_hash=abc&type=signup&next=/register/check-email",
      ),
    );

    expect(response.headers.get("location")).toBe(
      "https://gift-wise.de/register/check-email",
    );
  });

  it.each(["/..//evil.example", "/a/..//evil.example/x", "/.//evil.example"])(
    "ignoriert den normalisierten Fremd-Pfad %s und faellt auf /dashboard zurueck",
    async (next) => {
      verifyOtpMock.mockResolvedValue({ error: null });

      const response = await GET(
        confirmRequest(`?token_hash=abc&type=signup&next=${next}`),
      );

      expect(response.headers.get("location")).toBe(
        "https://gift-wise.de/dashboard",
      );
    },
  );

  it(
    "ignoriert einen absoluten next-Link (offene Weiterleitung) und faellt " +
      "auf /dashboard zurueck",
    async () => {
      verifyOtpMock.mockResolvedValue({ error: null });

      const response = await GET(
        confirmRequest(
          "?token_hash=abc&type=signup&next=https://evil.example/phish",
        ),
      );

      expect(response.headers.get("location")).toBe(
        "https://gift-wise.de/dashboard",
      );
    },
  );

  it("ignoriert einen protokoll-relativen next-Link (//evil.example)", async () => {
    verifyOtpMock.mockResolvedValue({ error: null });

    const response = await GET(
      confirmRequest("?token_hash=abc&type=signup&next=//evil.example"),
    );

    expect(response.headers.get("location")).toBe(
      "https://gift-wise.de/dashboard",
    );
  });

  it(
    "ignoriert einen next-Link mit Backslash (manche Parser behandeln " +
      "\\ wie /, Review-Feedback)",
    async () => {
      verifyOtpMock.mockResolvedValue({ error: null });

      const response = await GET(
        confirmRequest(
          "?token_hash=abc&type=signup&next=" +
            encodeURIComponent("/\\evil.example"),
        ),
      );

      expect(response.headers.get("location")).toBe(
        "https://gift-wise.de/dashboard",
      );
    },
  );

  it.each(["signup", "recovery"])(
    "leitet bei ungültigem/abgelaufenem %s-Token zur Startseite mit Fehlermeldung weiter",
    async (type) => {
      verifyOtpMock.mockResolvedValue({ error: { message: "expired" } });

      const response = await GET(
        confirmRequest(`?token_hash=abc&type=${type}&next=/dashboard`),
      );

      const location = new URL(response.headers.get("location")!);
      expect(location.origin).toBe("https://gift-wise.de");
      expect(location.pathname).toBe("/");
      expect(location.searchParams.get("error")).toBe(
        "Bestätigungslink ungültig oder abgelaufen",
      );
      expect(verifyOtpMock).toHaveBeenCalledTimes(1);
      expect(verifyOtpMock).toHaveBeenCalledWith({
        type,
        token_hash: "abc",
      });
    },
  );

  it.each([
    "",
    "?type=signup",
    "?token_hash=abc",
    "?token_hash=&type=recovery",
    "?token_hash=abc&type=",
    "?token_hash=abc&type=unknown",
    "?token_hash=abc&type=email",
    "?token_hash=abc&type=invite",
    "?token_hash=abc&type=__proto__",
    "?token_hash=abc&type=SIGNUP",
  ])("weist fehlende oder nicht unterstützte Parameter ab: %s", async (query) => {
    const response = await GET(confirmRequest(query));

    const location = new URL(response.headers.get("location")!);
    expect(location.origin).toBe("https://gift-wise.de");
    expect(location.pathname).toBe("/");
    expect(location.searchParams.has("error")).toBe(true);
    expect(verifyOtpMock).not.toHaveBeenCalled();
  });

  it(
    "leitet bei type=recovery ohne next-Parameter zu /konto/neues-passwort " +
      "weiter (Supabase haengt bei Passwort-Reset-Links kein next an, " +
      "siehe requestPasswordReset())",
    async () => {
      verifyOtpMock.mockResolvedValue({ error: null });

      const response = await GET(
        confirmRequest("?token_hash=abc&type=recovery"),
      );

      expect(response.headers.get("location")).toBe(
        "https://gift-wise.de/konto/neues-passwort",
      );
      expect(verifyOtpMock).toHaveBeenCalledTimes(1);
      expect(verifyOtpMock).toHaveBeenCalledWith({
        token_hash: "abc",
        type: "recovery",
      });
    },
  );

  it("ein echter next-Parameter hat bei type=recovery weiterhin Vorrang", async () => {
    verifyOtpMock.mockResolvedValue({ error: null });

    const response = await GET(
      confirmRequest("?token_hash=abc&type=recovery&next=/dashboard"),
    );

    expect(response.headers.get("location")).toBe(
      "https://gift-wise.de/dashboard",
    );
  });
});
