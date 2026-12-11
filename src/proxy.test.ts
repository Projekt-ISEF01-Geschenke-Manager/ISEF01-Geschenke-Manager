import { describe, it, expect, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

const user = { id: "user-1", aud: "authenticated" };

function session(expiresAt: number) {
  const payload = Buffer.from(
    JSON.stringify({ sub: user.id, exp: expiresAt }),
  ).toString("base64url");
  return {
    access_token: `eyJhbGciOiJIUzI1NiJ9.${payload}.signature`,
    refresh_token: "refresh",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: expiresAt,
    user,
  };
}

// Echter @supabase/ssr-Client, nur das Netzwerk ist ersetzt: so prueft der
// Test die Cookies, die beim Erneuern der Sitzung wirklich gesetzt werden.
describe("proxy", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("setzt das erneuerte Sitzungs-Cookie mit HttpOnly und Secure", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://projekt.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    const now = Math.floor(Date.now() / 1000);
    vi.stubGlobal("fetch", async (input: string | URL) =>
      Response.json(
        String(input).includes("/token") ? session(now + 3600) : user,
      ),
    );
    const expired = Buffer.from(JSON.stringify(session(now - 60))).toString(
      "base64url",
    );
    const request = new NextRequest("https://gift-wise.de/dashboard", {
      headers: { cookie: `sb-projekt-auth-token=base64-${expired}` },
    });

    const response = await proxy(request);

    const cookie = response.cookies.get("sb-projekt-auth-token");
    expect(cookie?.value).toBeTruthy();
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.secure).toBe(true);
  });
});
