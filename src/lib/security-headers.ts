// Sicherheits-Header fuer alle Antworten (siehe next.config.ts).
// Bewusst keine Content-Security-Policy: Next.js braucht dafuer Nonces fuer
// die Inline-Skripte, das waere eine eigene Umstellung.
export const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  // Freigabe-Links enthalten den Token im Pfad (/teilen/<token>): fremden
  // Seiten (z. B. Produktlinks) nur die Origin als Referer geben.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
];
