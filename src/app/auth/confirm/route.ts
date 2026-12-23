import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Supabase gibt in unseren E-Mail-Vorlagen den Typ signup bzw. recovery
// mit. Bei Recovery-Links fehlt in Produktion teilweise der next-Parameter,
// daher verwenden wir für die beiden bekannten Typen feste Standardziele.
const FALLBACK_PATH = "/dashboard";
const RECOVERY_PATH = "/konto/neues-passwort";

function invalidConfirmation(request: NextRequest) {
  return NextResponse.redirect(
    new URL(
      `/?error=${encodeURIComponent("Bestätigungslink ungültig oder abgelaufen")}`,
      request.url,
    ),
  );
}

// Nur ein Pfad auf der eigenen Seite, kein absoluter Link - sonst liesse
// sich "next" fuer eine offene Weiterleitung auf eine fremde Domain
// missbrauchen (Sicherheitshaertung im Rahmen von QA5). Rueckschlag-
// Backslashes koennten von manchen Parsern wie Schraegstriche behandelt
// werden - deshalb per echtem URL-Parsing gegen einen festen Dummy-Origin
// geprueft (Review-Feedback), statt nur den String zu inspizieren.
function safeNextPath(value: string | null, fallback: string): string {
  if (!value || value.includes("\\")) {
    return fallback;
  }

  try {
    const url = new URL(value, "http://localhost");
    const staysOnSameOrigin = url.origin === "http://localhost";
    const isSingleLeadingSlash =
      value.startsWith("/") && !value.startsWith("//");

    if (!staysOnSameOrigin || !isSingleLeadingSlash) {
      return fallback;
    }

    // URL-Normalisierung kann aus "/..//evil.com" den Pfad "//evil.com"
    // machen, der danach als protokollrelative Fremd-URL aufgeloest wuerde.
    if (url.pathname.startsWith("//")) {
      return fallback;
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

// Ziel des Bestätigungslinks aus der Supabase-Registrierungs-Mail.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type");

  // Query-Parameter sind untrusted input. Der Wert muss einem der beiden
  // von Giftwise unterstützten E-Mail-Flows entsprechen.
  if (!token_hash || (type !== "signup" && type !== "recovery")) {
    return invalidConfirmation(request);
  }

  // Erst die serverseitige Token-Prüfung authentifiziert den Nutzer.
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash });

  if (error) {
    return invalidConfirmation(request);
  }

  const fallback = type === "recovery" ? RECOVERY_PATH : FALLBACK_PATH;
  const next = safeNextPath(searchParams.get("next"), fallback);
  return NextResponse.redirect(new URL(next, request.url));
}
