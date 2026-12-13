import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeAccountId } from "@/lib/account-id";
import { GIFT_IMAGE_BUCKET } from "@/lib/gift-image";

// Anzahl Eintraege pro list()-Aufruf.
const PAGE_SIZE = 100;

// Obergrenze pro Ordner (200 x 100 = 20.000 Dateien): verhindert eine
// Endlosschleife, falls ein Eintrag nie verschwindet.
const MAX_ROUNDS = 200;

const REMOVE_ERROR = "Bilder konnten nicht gelöscht werden.";

type Bucket = ReturnType<SupabaseClient["storage"]["from"]>;

// Leert einen Ordner samt Unterordnern. list() liefert Unterordner als
// Eintraege mit id null; die Insert-Policy erlaubt beliebig tiefe Pfade
// unter {user_id}/, also koennen solche Ordner existieren.
async function removeFolder(bucket: Bucket, prefix: string): Promise<{ error?: string }> {
  // Immer wieder ab Offset 0 lesen: nach dem Entfernen ruecken die
  // restlichen Eintraege nach vorn, bis der Ordner leer ist.
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const { data, error } = await bucket.list(prefix, {
      limit: PAGE_SIZE,
      offset: 0,
    });
    if (error) {
      return { error: REMOVE_ERROR };
    }
    if (!data) return { error: REMOVE_ERROR };
    if (data.length === 0) return {};

    // Listeneintraege muessen einzelne Pfadsegmente sein.
    if (data.some(({ name }) => !name || name === "." || name === ".." || name.includes("/") || name.includes("\\"))) {
      return { error: REMOVE_ERROR };
    }

    const files = data.filter((entry) => entry.id !== null);
    const folders = data.filter((entry) => entry.id === null);

    if (files.length > 0) {
      const paths = files.map((file) => `${prefix}/${file.name}`);
      const { data: removed, error: removeError } = await bucket.remove(paths);
      // remove() meldet nicht gefundene Pfade nicht als Fehler, sondern
      // liefert nur die tatsaechlich geloeschten Objekte zurueck.
      if (removeError || (removed?.length ?? 0) < paths.length) {
        return { error: REMOVE_ERROR };
      }
    }

    for (const folder of folders) {
      const result = await removeFolder(bucket, `${prefix}/${folder.name}`);
      if (result.error) {
        return result;
      }
    }
  }

  return { error: REMOVE_ERROR };
}

// Entfernt alle Bild-Dateien eines Kontos ({user_id}/...) aus dem Bucket.
// Noetig, weil "on delete cascade" beim Loeschen des Auth-Kontos nur
// Tabellenzeilen entfernt, nicht aber Dateien im (oeffentlichen) Storage.
// Der Aufrufer braucht einen Client mit Zugriff auf alle Ordner (Service-
// Client) und loescht das Konto erst danach - bei einem Fehler bleibt das
// Konto bestehen und kann erneut geloescht werden.
export async function removeUserGiftImages(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ error?: string }> {
  const targetId = normalizeAccountId(userId);
  if (!targetId) return { error: REMOVE_ERROR };
  return removeFolder(supabase.storage.from(GIFT_IMAGE_BUCKET), targetId);
}
