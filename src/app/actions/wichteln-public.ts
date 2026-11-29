"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/service";
import { isValidHttpUrl } from "@/lib/url";
import {
  checkAndRecordAttempt,
  releaseAttempt,
  RATE_LIMIT_MESSAGE,
} from "@/lib/rate-limit";

// Oeffentliche, unauthentifizierte Aktionen fuer das Beitreten zu einer
// Wichtel-Gruppe (Einladungslink). Wie bei toggleGiftStatusViaSharedLink
// (shared-gifts.ts) gibt es hier keine eingeloggte Nutzer:in, gegen die RLS
// pruefen koennte - wichtel_participants hat bewusst keine RLS-Policy fuer
// den normalen Client (siehe Migration), also laeuft alles ueber den
// Service-Role-Client und die Zugehoerigkeits-Pruefungen passieren von Hand,
// hier im Code.

export type JoinGroupView = {
  groupId: string;
  groupName: string;
  participants: { id: string; name: string; claimed: boolean }[];
} | null;

export type ClaimParticipantState =
  | { error?: string; claimToken?: string }
  | undefined;

const GENERIC_INVITE_ERROR = "Dieser Einladungslink ist nicht mehr gültig.";
const ALREADY_CLAIMED_ERROR = "Dieser Name wurde gerade schon bestätigt.";
const INVALID_CLAIM_ERROR = "Dieser Link ist nicht mehr gültig.";
const MAX_WISH_TITLE_LENGTH = 120;

export async function getGroupForJoin(
  inviteToken: string,
): Promise<JoinGroupView> {
  const supabase = createServiceClient();

  const { data: group, error: groupError } = await supabase
    .from("wichtel_groups")
    .select("id, name")
    .eq("invite_token", inviteToken)
    .single();

  if (groupError || !group) {
    return null;
  }

  const { data: participants } = await supabase
    .from("wichtel_participants")
    .select("id, name, claim_token")
    .eq("group_id", group.id);

  return {
    groupId: group.id,
    groupName: group.name,
    // claim_token selbst wird nie nach aussen gegeben, nur das daraus
    // abgeleitete Boolean - sonst koennte eine fremde Person im Einladungs-
    // link den Claim-Token eines bereits bestaetigten Namens abgreifen und
    // sich als diese Person ausgeben.
    participants: (participants ?? []).map((participant) => ({
      id: participant.id,
      name: participant.name,
      claimed: participant.claim_token !== null,
    })),
  };
}

export async function claimParticipant(
  inviteToken: string,
  participantId: string,
): Promise<ClaimParticipantState> {
  // maxAttempts bewusst bei 20 belassen (wie "shared-status-toggle") -
  // identifier ist der Einladungs-Token, den sich alle Teilnehmenden einer
  // Gruppe teilen. Ein erfolgreicher Claim gibt die Reservierung deshalb
  // wieder frei (wie beim Login in auth.ts), damit ein legitimer Beitritt
  // nicht selbst dazu beitraegt, den Rest der Gruppe auszusperren -
  // fehlgeschlagene/boesartige Versuche zaehlen weiterhin gegen das Limit.
  const rateLimit = await checkAndRecordAttempt(
    "wichteln-claim",
    inviteToken,
    { maxAttempts: 20 },
  );
  if (rateLimit.limited) {
    return { error: RATE_LIMIT_MESSAGE };
  }
  const { attemptId } = rateLimit;

  const supabase = createServiceClient();

  const { data: group, error: groupError } = await supabase
    .from("wichtel_groups")
    .select("id")
    .eq("invite_token", inviteToken)
    .single();

  if (groupError || !group) {
    return { error: GENERIC_INVITE_ERROR };
  }

  // Zugehoerigkeits-Pruefung von Hand, bevor ueberhaupt ein Update versucht
  // wird - ein Einladungslink darf nicht genutzt werden, um eine participantId
  // aus einer fremden Gruppe zu bestaetigen (kein Info-Leak, keine Nebenwirkung).
  const { data: participant, error: participantError } = await supabase
    .from("wichtel_participants")
    .select("id, group_id")
    .eq("id", participantId)
    .single();

  if (participantError || !participant || participant.group_id !== group.id) {
    return { error: GENERIC_INVITE_ERROR };
  }

  // Atomares Update: is("claim_token", null) in derselben Kette wie die
  // beiden eq()-Filter ist das, was verhindert, dass zwei Besucher:innen
  // gleichzeitig denselben Namen bestaetigen (Race Condition) - ein
  // vorheriges Lesen+Schreiben waere hier angreifbar.
  const { data, error } = await supabase
    .from("wichtel_participants")
    .update({
      claim_token: crypto.randomUUID(),
      claimed_at: new Date().toISOString(),
    })
    .eq("id", participantId)
    .eq("group_id", group.id)
    .is("claim_token", null)
    .select("claim_token")
    .single();

  if (error || !data) {
    return { error: ALREADY_CLAIMED_ERROR };
  }

  await releaseAttempt(attemptId);

  (await cookies()).set(`wichtel_claim_${group.id}`, data.claim_token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  return { claimToken: data.claim_token };
}

// Oeffentliche, unauthentifizierte Aktionen fuer die persoenliche Seite
// einer bereits bestaetigten Person (claim_token aus dem Cookie, siehe
// claimParticipant oben). Wie bei getGroupForJoin/claimParticipant gibt es
// keine eingeloggte Nutzer:in, gegen die RLS pruefen koennte - alles laeuft
// ueber den Service-Role-Client, die Zugehoerigkeits-Pruefungen passieren
// von Hand.

export type Wish = { id: string; title: string; link: string | null };

export type ParticipantView =
  | {
      phase: "waiting";
      participantId: string;
      name: string;
      wishes: Wish[];
    }
  | {
      phase: "assigned";
      participantId: string;
      name: string;
      myWishes: Wish[];
      receiverName: string;
      receiverWishes: Wish[];
    }
  | null;

export async function getParticipantByClaimToken(
  claimToken: string,
): Promise<ParticipantView> {
  const supabase = createServiceClient();

  const { data: participant, error: participantError } = await supabase
    .from("wichtel_participants")
    .select("id, name, group_id")
    .eq("claim_token", claimToken)
    .single();

  if (participantError || !participant) {
    return null;
  }

  const { data: group, error: groupError } = await supabase
    .from("wichtel_groups")
    .select("drawn_at")
    .eq("id", participant.group_id)
    .single();

  if (groupError || !group) {
    return null;
  }

  // Die eigene Wunschliste bleibt auch nach dem Losen weiter pflegbar (sie
  // ist fuer die Person, die diese hier beschenkt - nicht fuer einen
  // selbst), deshalb wird sie unabhaengig von der Phase geladen.
  const { data: myWishes } = await supabase
    .from("wichtel_wishes")
    .select("id, title, link")
    .eq("participant_id", participant.id);

  if (group.drawn_at === null) {
    return {
      phase: "waiting",
      participantId: participant.id,
      name: participant.name,
      wishes: (myWishes ?? []) as Wish[],
    };
  }

  // Nach dem Losen: Zuordnung auflösen (wen beschenke ich?). giver_id muss
  // die eigene, ueber den Claim-Token aufgeloeste participantId sein - sonst
  // koennte man an die Zuordnung einer fremden Person geraten.
  const { data: assignment, error: assignmentError } = await supabase
    .from("wichtel_assignments")
    .select("receiver_id")
    .eq("giver_id", participant.id)
    .single();

  if (assignmentError || !assignment) {
    return null;
  }

  const { data: receiver, error: receiverError } = await supabase
    .from("wichtel_participants")
    .select("id, name")
    .eq("id", assignment.receiver_id)
    .single();

  if (receiverError || !receiver) {
    return null;
  }

  const { data: receiverWishes } = await supabase
    .from("wichtel_wishes")
    .select("id, title, link")
    .eq("participant_id", receiver.id);

  // myWishes (eigene Liste) und receiverWishes (Liste der beschenkten
  // Person) sind bewusst zwei getrennte Felder - niemals zusammenfuehren,
  // sonst koennte die eigene Wunschliste faelschlich als die der
  // zugeteilten Person angezeigt werden oder umgekehrt.
  return {
    phase: "assigned",
    participantId: participant.id,
    name: participant.name,
    myWishes: (myWishes ?? []) as Wish[],
    receiverName: receiver.name,
    receiverWishes: (receiverWishes ?? []) as Wish[],
  };
}

export type WishFormState = { error?: string; success?: boolean } | undefined;

export async function upsertWish(
  claimToken: string,
  _prevState: WishFormState,
  formData: FormData,
): Promise<WishFormState> {
  const rawTitle = formData.get("title");
  const trimmedTitle = typeof rawTitle === "string" ? rawTitle.trim() : "";

  if (!trimmedTitle) {
    return { error: "Bitte gib einen Titel ein." };
  }
  if (trimmedTitle.length > MAX_WISH_TITLE_LENGTH) {
    return {
      error: `Titel darf höchstens ${MAX_WISH_TITLE_LENGTH} Zeichen lang sein.`,
    };
  }

  const rawLink = formData.get("link");
  const trimmedLink =
    (typeof rawLink === "string" ? rawLink.trim() : "") || null;

  // Nur http(s)-Links erlauben, bevor der Wert gespeichert wird - der Link
  // wird spaeter der beschenkten Person als <a href> angezeigt
  // (receiverWishes), ein javascript:-Link waere sonst XSS (wie bei
  // createGift in gifts.ts).
  if (trimmedLink && !isValidHttpUrl(trimmedLink)) {
    return {
      error: "Bitte gib einen gültigen Link an (beginnend mit http:// oder https://).",
    };
  }

  // Rate-Limit grosszuegiger als der strenge Standard-Rahmen (QA5, siehe
  // rate-limit.ts) - wie bei "shared-status-toggle" traegt eine Person beim
  // Ausfuellen ihrer Wunschliste realistisch mehrere Wuensche hintereinander
  // ein, das ist kein Angriffsmuster.
  const { limited } = await checkAndRecordAttempt(
    "wichteln-wish",
    claimToken,
    { maxAttempts: 30 },
  );
  if (limited) {
    return { error: RATE_LIMIT_MESSAGE };
  }

  const supabase = createServiceClient();

  const { data: participant, error: participantError } = await supabase
    .from("wichtel_participants")
    .select("id")
    .eq("claim_token", claimToken)
    .single();

  if (participantError || !participant) {
    return { error: INVALID_CLAIM_ERROR };
  }

  // participant_id kommt ausschliesslich aus der ueber den Claim-Token
  // aufgeloesten Zeile, nie aus formData - sonst koennte eine manipulierte
  // Anfrage einen Wunsch im Namen einer fremden Person anlegen.
  const { error } = await supabase.from("wichtel_wishes").insert({
    participant_id: participant.id,
    title: trimmedTitle,
    link: trimmedLink,
  });

  if (error) {
    return { error: error.message };
  }

  // Nur bei Erfolg neu validieren - wie bei toggleGiftStatusViaSharedLink
  // (shared-gifts.ts) soll ein Fehlerfall die aktuelle Route nicht neu
  // rendern (Task 7 - persoenliche Seite - haengt die eigene Liste direkt
  // an diese Aktion).
  revalidatePath(`/wichteln/p/${claimToken}`);
  return { success: true };
}

export async function deleteWish(
  claimToken: string,
  wishId: string,
): Promise<{ error?: string } | undefined> {
  const supabase = createServiceClient();

  const { data: participant, error: participantError } = await supabase
    .from("wichtel_participants")
    .select("id")
    .eq("claim_token", claimToken)
    .single();

  if (participantError || !participant) {
    return { error: INVALID_CLAIM_ERROR };
  }

  // Der participant_id-Filter im selben delete()-Aufruf wie die wishId ist
  // das, was das Loeschen fremder Wuensche verhindert, auch ohne
  // RLS-Backstop auf wichtel_wishes (siehe Migration).
  const { error } = await supabase
    .from("wichtel_wishes")
    .delete()
    .eq("id", wishId)
    .eq("participant_id", participant.id);

  if (error) {
    return { error: error.message };
  }

  // Nur bei Erfolg neu validieren - siehe upsertWish oben.
  revalidatePath(`/wichteln/p/${claimToken}`);
  return undefined;
}
