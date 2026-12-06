import { requireUser } from "@/lib/supabase/server";
import {
  FullListLoadError,
  fullListDate,
  loadFullList,
  renderFullListHtml,
  type FullListPerson,
} from "@/lib/full-list";

// A11 "speicherbar": liefert die Gesamtliste als eigenstaendige HTML-Datei
// zum Herunterladen. Nur eingeloggt (requireUser leitet sonst zur
// Startseite weiter), nur eigene Daten (RLS).
// HTML als Antwort ist hier Absicht (Codacy meldet das als Fund): jeder
// Datenbankwert wird in renderFullListHtml per escapeHtml maskiert, dazu
// verbietet ein CSP-Meta-Tag in der Datei Skripte (Defense in Depth).
export async function GET() {
  const { supabase } = await requireUser();
  // Nur loadFullList im try/catch (requireUser-Redirect nicht abfangen).
  // Bei einem Ladefehler bewusst OHNE Content-Disposition: der Browser zeigt
  // nur den Hinweis an und speichert keine (unvollstaendige) Datei.
  let people: FullListPerson[];
  try {
    people = await loadFullList(supabase);
  } catch (error) {
    if (!(error instanceof FullListLoadError)) throw error;
    return new Response(
      "Die Gesamtliste konnte gerade nicht geladen werden. Bitte versuche es später erneut.",
      {
        status: 500,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  }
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
