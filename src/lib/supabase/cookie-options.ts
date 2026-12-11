// QA5: Sitzungs-Cookie mit HttpOnly + Secure. @supabase/ssr setzt
// standardmaessig httpOnly:false (fuer den Browser-Client gedacht, der hier
// nirgends verwendet wird - jede Auth-Aktion laeuft serverseitig). SameSite
// "lax" ist bereits der Default und bleibt dabei, damit
// E-Mail-Bestaetigungslinks (externe Navigation) weiter funktionieren.
// Gilt fuer jeden Server-Client, der Cookies schreibt (server.ts, proxy.ts).
export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
};
