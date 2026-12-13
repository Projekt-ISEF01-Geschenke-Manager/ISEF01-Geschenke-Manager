import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// Nur serverseitig und Pflicht fuer: Rate-Limit (Login, Registrierung,
// Passwort-Reset, Abhaken, Wichteln), Cron-Jobs, Admin, Wichteln und die
// oeffentliche Teilen-Route (/teilen/[token], kein Login). Ohne
// SUPABASE_SERVICE_ROLE_KEY scheitern all diese Pfade.
// Der Secret Key umgeht RLS vollstaendig - RLS kann "gehoert dieser Token
// zu dieser Zeile" fuer anonyme Zugriffe nicht sauber abbilden, siehe
// docs/database-schema.md Abschnitt 3. Bei der Teilen-Route ist der Token
// selbst das Zugriffsrecht; sie prueft ihn explizit und gibt gezielt nur die
// zugeordneten Personen/Ideen zurueck. Niemals fuer normale
// Nutzer:innen-Datenzugriffe verwenden - dafuer immer createClient()/requireUser().
export function createServiceClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}
