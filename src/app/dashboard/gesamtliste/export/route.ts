import { requireUser } from "@/lib/supabase/server";
import { fullListDate, loadFullList, renderFullListHtml } from "@/lib/full-list";

// A11 "speicherbar": liefert die Gesamtliste als eigenstaendige HTML-Datei
// zum Herunterladen. Nur eingeloggt (requireUser leitet sonst zur
// Startseite weiter), nur eigene Daten (RLS).
// HTML als Antwort ist hier Absicht (Codacy meldet das als Fund): jeder
// Datenbankwert wird in renderFullListHtml per escapeHtml maskiert, dazu
// verbietet ein CSP-Meta-Tag in der Datei Skripte (Defense in Depth).
export async function GET() {
  const { supabase } = await requireUser();
  const people = await loadFullList(supabase);
  const date = fullListDate(new Date());
  const html = renderFullListHtml(people, { generatedOn: date.display });

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // attachment = nicht im Browser anzeigen, sondern als Datei speichern
      "Content-Disposition": `attachment; filename="giftwise-gesamtliste-${date.iso}.html"`,
      // Persoenliche Daten: nirgends zwischenspeichern.
      "Cache-Control": "no-store",
      // Browser soll den Typ nicht selbst erraten, sondern Content-Type nehmen.
      "X-Content-Type-Options": "nosniff",
    },
  });
}
