"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isValidHttpUrl } from "@/lib/url";
import { GIFT_STATUSES, type GiftStatus } from "@/lib/gift-status";
import {
  GIFT_IMAGE_BUCKET,
  MAX_GIFT_IMAGE_BYTES,
  ALLOWED_GIFT_IMAGE_TYPES,
  giftImagePath,
} from "@/lib/gift-image";
import { fetchLinkPreview } from "@/lib/link-preview";

export type { GiftStatus };

// Server Actions sind als Endpunkte aufrufbar, nicht nur ueber das eigene
// Formular - formData.get() kann daher null oder eine File liefern statt
// des erwarteten Strings. Gibt in dem Fall "" zurueck statt mit .trim() auf
// null/File zu crashen, siehe auth.ts.
function formString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

export type GiftFormState =
  | {
      error?: string;
      success?: boolean;
      values?: {
        personId: string;
        title: string;
        link: string;
        occasionId: string;
      };
    }
  | undefined;

// A8: "Pflichtfelder nur Person und Titel; Link optional" - Bild/Anlass
// ausfuehrlicher editieren folgt mit der Personenseite (A5)/Stufe 3.
export async function createGift(
  _prevState: GiftFormState,
  formData: FormData,
): Promise<GiftFormState> {
  const personId = formString(formData.get("personId"));
  const title = formString(formData.get("title"));
  const link = formString(formData.get("link"));
  const occasionId = formString(formData.get("occasionId"));

  const values = { personId, title, link, occasionId };

  if (!personId) {
    return { error: "Bitte wähle aus, für wen die Idee ist.", values };
  }
  if (!title) {
    return { error: "Bitte gib einen Titel für die Idee ein.", values };
  }
  if (link && !isValidHttpUrl(link)) {
    return {
      error: "Bitte gib einen gültigen Link an (beginnend mit http:// oder https://).",
      values,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Bitte melde dich erneut an.", values };
  }

  // Best-effort: Vorschaubild vom Link (og:image) ermitteln, falls ein Link
  // angegeben ist - schlaegt das fehl (keine Seite, kein og:image, Timeout,
  // SSRF-Block), bleibt die Idee trotzdem speicherbar, nur ohne Vorschau.
  const linkPreviewUrl = link ? await fetchLinkPreview(link) : null;

  const { error } = await supabase.from("gifts").insert({
    user_id: user.id,
    person_id: personId,
    occasion_id: occasionId || null,
    title,
    link: link || null,
    link_preview_url: linkPreviewUrl,
  });

  if (error) {
    return { error: "Die Idee konnte nicht gespeichert werden.", values };
  }

  revalidatePath("/dashboard", "layout");
  return { success: true };
}

// Spiegelt updatePerson() in people.ts: giftId per bind() vorne angehängt,
// Person bleibt beim Bearbeiten unveraendert (eine Idee kann nicht einer
// anderen Person zugeordnet werden) - deshalb kein personId-Feld im
// Formular, values.personId bleibt leer und wird von GiftItem nicht
// angezeigt.
export async function updateGift(
  giftId: string,
  _prevState: GiftFormState,
  formData: FormData,
): Promise<GiftFormState> {
  const title = formString(formData.get("title"));
  const link = formString(formData.get("link"));
  const occasionId = formString(formData.get("occasionId"));
  const image = formData.get("image");

  const values = { personId: "", title, link, occasionId };

  if (!title) {
    return { error: "Bitte gib einen Titel für die Idee ein.", values };
  }
  if (link && !isValidHttpUrl(link)) {
    return {
      error: "Bitte gib einen gültigen Link an (beginnend mit http:// oder https://).",
      values,
    };
  }

  const supabase = await createClient();

  // Vorher pruefen statt erst beim Bild-Upload (Review-Fund): sonst koennte
  // auch ohne Login/Berechtigung schon der Link-Vorschau-Abruf unten
  // ausgeloest werden, bevor das anschliessende update() per RLS ohnehin
  // ins Leere liefe - das wuerde den Server fuer beliebig viele Netzwerk-
  // Anfragen an fremde Seiten missbrauchbar machen, ganz ohne Login.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Bitte melde dich erneut an.", values };
  }

  const { data: currentGift } = await supabase
    .from("gifts")
    .select("link, link_preview_url")
    .eq("id", giftId)
    .single();

  const update: Record<string, unknown> = {
    title,
    link: link || null,
    occasion_id: occasionId || null,
  };

  // Vorschaubild neu ermitteln, wenn sich der Link geaendert hat - oder,
  // auch ohne Aenderung, wenn noch nie eine Vorschau da war (z. B. weil die
  // Idee vor diesem Feature angelegt wurde, oder ein frueherer Abruf
  // fehlschlug). Ohne Aenderung UND mit vorhandener Vorschau bleibt die
  // Vorschau unangetastet - sonst wuerde jede Bearbeitung unnoetig einen
  // Netzwerk-Request an die fremde Seite ausloesen.
  const linkChanged = link !== (currentGift?.link ?? "");
  const previewStillMissing = Boolean(link) && !currentGift?.link_preview_url;
  if (linkChanged || previewStillMissing) {
    update.link_preview_url = link ? await fetchLinkPreview(link) : null;
  }

  // Leeres <input type="file"> liefert ein File mit Groesse 0, nicht null -
  // nur dann tatsaechlich hochladen, sonst bleibt image_url unveraendert.
  if (image instanceof File && image.size > 0) {
    if (!ALLOWED_GIFT_IMAGE_TYPES.includes(image.type as (typeof ALLOWED_GIFT_IMAGE_TYPES)[number])) {
      return {
        error: "Bitte lade ein Bild im Format JPEG, PNG, WebP oder GIF hoch.",
        values,
      };
    }
    if (image.size > MAX_GIFT_IMAGE_BYTES) {
      return { error: "Das Bild darf höchstens 4 MB groß sein.", values };
    }

    const path = giftImagePath(user.id, giftId);
    const { error: uploadError } = await supabase.storage
      .from(GIFT_IMAGE_BUCKET)
      .upload(path, image, { contentType: image.type, upsert: true });
    if (uploadError) {
      return { error: "Das Bild konnte nicht hochgeladen werden.", values };
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from(GIFT_IMAGE_BUCKET).getPublicUrl(path);
    // Ein erneuter Upload ueberschreibt denselben Pfad (upsert) - die URL
    // selbst bliebe sonst identisch, obwohl sich der Inhalt geaendert hat,
    // und Browser/CDN wuerden weiter die alte Datei aus dem Cache zeigen
    // (Review-Fund). Cache-Buster erzwingt einen frischen Abruf. crypto.
    // randomUUID() statt Date.now(), damit zwei Uploads in derselben
    // Millisekunde nie dieselbe URL ergeben.
    update.image_url = `${publicUrl}?v=${crypto.randomUUID()}`;
  }

  // RLS stellt sicher, dass nur die eigene Idee bearbeitet werden kann,
  // auch falls giftId manipuliert wird.
  const { error } = await supabase.from("gifts").update(update).eq("id", giftId);

  if (error) {
    return { error: "Die Idee konnte nicht gespeichert werden.", values };
  }

  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function setGiftStatus(giftId: string, status: GiftStatus) {
  if (!GIFT_STATUSES.includes(status)) {
    throw new Error(`Ungültiger Status: ${status}`);
  }

  const supabase = await createClient();
  // Beim Zurücksetzen auf "offen" auch den Namen der besorgenden Person
  // leeren (wie in der Migration beschrieben und wie die geteilte Ansicht
  // es tut, #267). Sonst erscheint er beim nächsten "besorgt" wieder.
  const update =
    status === "idea" ? { status, purchased_by: null } : { status };
  const { error } = await supabase.from("gifts").update(update).eq("id", giftId);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/dashboard", "layout");
}

export type DeleteGiftState = { error?: string; success?: boolean } | undefined;

export async function deleteGift(
  giftId: string,
  // Zweiter Parameter (prevState von useActionState) wird nicht
  // ausgewertet, muss aber fuer die Bindung in der Signatur stehen.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  prevState?: DeleteGiftState,
): Promise<DeleteGiftState> {
  const supabase = await createClient();
  // RLS stellt sicher, dass nur die eigene Idee geloescht werden kann,
  // auch falls giftId manipuliert wird.
  const { error } = await supabase.from("gifts").delete().eq("id", giftId);

  if (error) {
    return { error: "Die Idee konnte nicht gelöscht werden." };
  }

  // Best-effort: Bild-Datei mitloeschen, falls vorhanden. Schlaegt das fehl
  // (oder gab es nie eine), blockiert das nicht das Loeschen der Idee selbst.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    await supabase.storage.from(GIFT_IMAGE_BUCKET).remove([giftImagePath(user.id, giftId)]);
  }

  revalidatePath("/dashboard", "layout");
  return { success: true };
}

type PastGiftValues = {
  title: string;
  occasionId: string;
  giftDate: string;
  description: string;
};

export type PastGiftFormState =
  | { error?: string; success?: boolean; values?: PastGiftValues }
  | undefined;

// Date rollt unmoegliche Tage weiter (30. Februar -> 2. Maerz), deshalb der
// Vergleich mit der Eingabe.
function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Gemeinsame Pruefung fuer Nachtragen und Bearbeiten frueherer Geschenke.
function readPastGiftForm(formData: FormData): { values: PastGiftValues; error?: string } {
  const values = {
    title: formString(formData.get("title")),
    occasionId: formString(formData.get("occasionId")),
    giftDate: formString(formData.get("giftDate")),
    description: formString(formData.get("description")),
  };

  if (!values.title) {
    return { values, error: "Bitte gib einen Titel für das Geschenk ein." };
  }
  if (!values.giftDate) {
    return { values, error: "Bitte gib ein Datum an." };
  }
  if (!isValidIsoDate(values.giftDate)) {
    return { values, error: "Bitte gib ein gültiges Datum an." };
  }
  return { values };
}

// #21: Geschenk direkt als "Frühere Geschenke"-Eintrag anlegen, ohne den
// Umweg über eine Idee - fuer Geschenke, die schon vor der Nutzung der App
// gegeben wurden, spontane Geschenke ohne vorherige Idee, oder Anlaesse
// ohne festes Datum (eigene Anlaesse/"ohne Anlass"), die der taegliche
// convert-past-gifts-Job nicht automatisch erfassen kann (siehe dort).
export async function addPastGift(
  personId: string,
  _prevState: PastGiftFormState,
  formData: FormData,
): Promise<PastGiftFormState> {
  const { values, error: validationError } = readPastGiftForm(formData);
  if (validationError) {
    return { error: validationError, values };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Bitte melde dich erneut an.", values };
  }

  const { error } = await supabase.from("gifts").insert({
    user_id: user.id,
    person_id: personId,
    occasion_id: values.occasionId || null,
    title: values.title,
    status: "given",
    gift_date: values.giftDate,
    description: values.description || null,
  });

  if (error) {
    return { error: "Das frühere Geschenk konnte nicht gespeichert werden.", values };
  }

  revalidatePath("/dashboard", "layout");
  return { success: true };
}

// #340: Eintrag unter "Frühere Geschenke" korrigieren - egal ob nachgetragen
// oder vom convert-past-gifts-Job uebernommen. Status und Person bleiben
// unveraendert.
export async function updatePastGift(
  giftId: string,
  _prevState: PastGiftFormState,
  formData: FormData,
): Promise<PastGiftFormState> {
  const { values, error: validationError } = readPastGiftForm(formData);
  if (validationError) {
    return { error: validationError, values };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Bitte melde dich erneut an.", values };
  }

  // RLS laesst nur eigene Geschenke (und eigene Anlaesse) zu, der Filter auf
  // "given" nur Eintraege im Verlauf. Trifft das Update keine Zeile, meldet
  // Supabase keinen Fehler - deshalb die geaenderten Zeilen zurueckgeben
  // lassen, statt einen Erfolg anzuzeigen, der keiner war.
  const { data, error } = await supabase
    .from("gifts")
    .update({
      title: values.title,
      occasion_id: values.occasionId || null,
      gift_date: values.giftDate,
      description: values.description || null,
    })
    .eq("id", giftId)
    .eq("status", "given")
    .select("id");

  if (error) {
    return { error: "Das frühere Geschenk konnte nicht gespeichert werden.", values };
  }
  if (!data || data.length === 0) {
    return { error: "Das frühere Geschenk wurde nicht gefunden.", values };
  }

  revalidatePath("/dashboard", "layout");
  return { success: true };
}

// Nur Eintraege im Verlauf loeschen; eine inzwischen geaenderte Idee oder
// ein fremdes Geschenk darf nicht als erfolgreicher Loeschvorgang gelten.
export async function deletePastGift(
  giftId: string,
  // Siehe deleteGift: nur fuer die Bindung an useActionState noetig.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  prevState?: DeleteGiftState,
): Promise<DeleteGiftState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Bitte melde dich erneut an." };
  }

  // Filter atomar zusammen mit der Loeschung, nicht getrennt vorab lesen.
  // RLS begrenzt den Zugriff zusaetzlich auf das eigene Konto.
  const { data, error } = await supabase
    .from("gifts")
    .delete()
    .eq("id", giftId)
    .eq("user_id", user.id)
    .eq("status", "given")
    .select("id");

  if (error) {
    return { error: "Das frühere Geschenk konnte nicht gelöscht werden." };
  }
  if (!data || data.length === 0) {
    return { error: "Das frühere Geschenk wurde nicht gefunden." };
  }

  // Bestehende Best-effort-Bereinigung, erst nach tatsaechlicher Loeschung.
  await supabase.storage.from(GIFT_IMAGE_BUCKET).remove([giftImagePath(user.id, giftId)]);

  revalidatePath("/dashboard", "layout");
  return { success: true };
}
