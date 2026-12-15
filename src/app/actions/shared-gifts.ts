"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/service";
import { checkAndRecordAttempt, RATE_LIMIT_MESSAGE } from "@/lib/rate-limit";
import { ACTIVE_GIFT_STATUSES, type GiftStatus } from "@/lib/gift-status";
import { userErrorMessage } from "@/lib/user-error";

export type SharedGiftStatusState = { error?: string; success?: boolean } | undefined;

// Oeffentliche, unauthentifizierte Aktion fuer die geteilte Ansicht (A10) -
// Besucher ohne Konto koennen eine Idee als besorgt/offen markieren, damit
// nicht mehrere Leute dasselbe Geschenk kaufen (Feedback: "sonst weiß
// niemand was schon besorgt wurde"). Laeuft ueber den Service-Role-Client,
// weil es keinen eingeloggten Nutzer gibt, gegen den RLS pruefen koennte -
// der Token selbst ist das Zugriffsrecht (wie beim Lesen der Seite, siehe
// page.tsx), deshalb die Zugehoerigkeits-Pruefung unten von Hand.
const MAX_PURCHASED_BY_LENGTH = 80;

export async function toggleGiftStatusViaSharedLink(
  token: string,
  giftId: string,
  nextStatus: GiftStatus,
  // Zweiter/dritter Parameter von useActionState (prevState/formData) -
  // Name kommt ueber formData statt als eigenes Argument, weil er anders
  // als token/giftId/nextStatus erst beim Absenden des Popups feststeht,
  // nicht schon beim Binden der Aktion (siehe shared-gift-item.tsx).
  // Freiwillige Namensangabe beim Markieren als besorgt (Feedback: "Max hat
  // das schon besorgt" statt nur "besorgt", da mehrere anonyme Besucher
  // denselben Link nutzen koennen). Wird beim Zuruecksetzen auf "idea"
  // ignoriert - siehe purchasedBy-Zuweisung unten.
  _prevState: SharedGiftStatusState,
  formData: FormData,
): Promise<SharedGiftStatusState> {
  // Nicht GIFT_STATUSES (enthaelt seit #26 auch "given") - "given" ist eine
  // private, dokumentierte Geschenke-Historie und darf nur ueber die
  // eingeloggte convertGiftToGiven-Aktion gesetzt werden, niemals ueber den
  // oeffentlichen, unauthentifizierten Link.
  if (!ACTIVE_GIFT_STATUSES.includes(nextStatus as (typeof ACTIVE_GIFT_STATUSES)[number])) {
    return { error: "Ungültiger Status." };
  }

  const rawName = formData.get("purchasedBy");
  const trimmedName =
    (typeof rawName === "string" ? rawName.trim() : "") || null;
  if (trimmedName && trimmedName.length > MAX_PURCHASED_BY_LENGTH) {
    return {
      error: `Name darf höchstens ${MAX_PURCHASED_BY_LENGTH} Zeichen lang sein.`,
    };
  }

  const { limited } = await checkAndRecordAttempt(
    "shared-status-toggle",
    token,
    { maxAttempts: 30 },
  );
  if (limited) {
    return { error: RATE_LIMIT_MESSAGE };
  }

  const supabase = createServiceClient();

  const { data: link } = await supabase
    .from("shared_links")
    .select("user_id, shared_link_people(person_id)")
    .eq("token", token)
    .single();

  if (!link) {
    return { error: "Dieser Link ist nicht mehr gültig." };
  }

  const allowedPersonIds = (
    link.shared_link_people as unknown as { person_id: string }[]
  ).map((entry) => entry.person_id);
  if (allowedPersonIds.length === 0) {
    return { error: "Diese Idee gehört nicht zu diesem geteilten Link." };
  }

  const { data: gift } = await supabase
    .from("gifts")
    .select("id, person_id, status")
    .eq("id", giftId)
    .eq("user_id", link.user_id)
    .in("person_id", allowedPersonIds)
    .in("status", ACTIVE_GIFT_STATUSES)
    .single();

  // Nur Ideen umschalten, die tatsaechlich zu einer ueber DIESEN Token
  // freigegebenen Person gehoeren - sonst koennte ein gueltiger Token
  // genutzt werden, um eine fremde giftId (von einer anderen, nicht
  // freigegebenen Person) umzuschalten.
  // "given" (private Historie) wird auf der geteilten Seite nie angezeigt und
  // darf hier auch nicht per Gift-ID zurueck in die oeffentliche Liste geholt
  // werden.
  if (
    !gift ||
    !allowedPersonIds.includes(gift.person_id) ||
    !ACTIVE_GIFT_STATUSES.includes(gift.status as (typeof ACTIVE_GIFT_STATUSES)[number])
  ) {
    return { error: "Diese Idee gehört nicht zu diesem geteilten Link." };
  }

  // Beim Zuruecksetzen auf "idea" (nicht mehr besorgt) auch den Namen
  // wieder leeren - sonst stuende nach einem Rueckgaengig noch der alte
  // Name bei einer wieder offenen Idee.
  // Dieselben Rechte- und Statusfilter im Update erneut prüfen: hat sich
  // die Zuordnung oder der Status zwischenzeitlich geändert, bleibt die
  // Idee unverändert, wenn sie nicht mehr im freigegebenen Bereich liegt.
  const { data: updated, error } = await supabase
    .from("gifts")
    .update({
      status: nextStatus,
      purchased_by: nextStatus === "purchased" ? trimmedName : null,
    })
    .eq("id", giftId)
    .eq("user_id", link.user_id)
    .in("person_id", allowedPersonIds)
    .in("status", ACTIVE_GIFT_STATUSES)
    .select("id");

  if (error) {
    return { error: userErrorMessage(error.message, "Der Status konnte nicht geändert werden.") };
  }
  if (!updated || updated.length === 0) {
    return { error: "Diese Idee gehört nicht zu diesem geteilten Link." };
  }

  revalidatePath(`/teilen/${token}`);
  return { success: true };
}
