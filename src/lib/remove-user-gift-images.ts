import type { SupabaseClient } from "@supabase/supabase-js";
import { GIFT_IMAGE_BUCKET, giftImagePath } from "@/lib/gift-image";

// list() liefert pro Aufruf hoechstens so viele Eintraege.
const PAGE_SIZE = 100;

const REMOVE_ERROR = "Bilder konnten nicht gelöscht werden.";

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
  const bucket = supabase.storage.from(GIFT_IMAGE_BUCKET);

  // Immer wieder ab Offset 0 lesen: nach dem Entfernen ruecken die
  // restlichen Dateien nach vorn, bis der Ordner leer ist.
  while (true) {
    const { data, error } = await bucket.list(userId, {
      limit: PAGE_SIZE,
      offset: 0,
    });
    if (error) {
      return { error: REMOVE_ERROR };
    }
    if (!data || data.length === 0) {
      return {};
    }

    const { error: removeError } = await bucket.remove(
      data.map((file) => giftImagePath(userId, file.name)),
    );
    if (removeError) {
      return { error: REMOVE_ERROR };
    }
  }
}
