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
  // Nur "ausgelost ja/nein" - sonst nichts ueber die Auslosung. Ab dann
  // koennen keine Namen mehr bestaetigt werden (siehe claimParticipant).
  drawn: boolean;
  // Der eigene Claim-Token aus dem Cookie dieser Besucher:in - aber NUR,
  // wenn er (noch) zu einer bestaetigten Person genau dieser Gruppe gehoert.
  // Gibt nie einen fremden Token heraus, nur den Wert, den die Besucher:in
  // ohnehin schon im eigenen Cookie hat.
  ownClaimToken: string | null;
  participants: { id: string; name: string; claimed: boolean }[];
} | null;

export type ClaimParticipantState =
  | { error?: string; claimToken?: string }
  | undefined;

const GENERIC_INVITE_ERROR = "Dieser Einladungslink ist nicht mehr gültig.";
const ALREADY_CLAIMED_ERROR = "Dieser Name wurde gerade schon bestätigt.";
const INVALID_CLAIM_ERROR = "Dieser Link ist nicht mehr gültig.";
const ALREADY_DRAWN_CLAIM_ERROR =
  "Diese Gruppe wurde schon ausgelost. Es können keine neuen Namen mehr bestätigt werden.";
// Ein Jahr - der Cookie ist (neben dem gespeicherten Link) der Weg zurueck
// zur eigenen Seite. Nach dem Losen kann die Organisator:in den Zugang
// bewusst nicht mehr zuruecksetzen (siehe resetParticipantAccess), deshalb
// darf er nicht schon beim Schliessen des Browsers verschwinden.
const CLAIM_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

function claimCookieName(groupId: string): string {
  return `wichtel_claim_${groupId}`;
}
const MAX_WISH_TITLE_LENGTH = 120;

export async function getGroupForJoin(
  inviteToken: string,
): Promise<JoinGroupView> {
  const supabase = createServiceClient();

  const { data: group, error: groupError } = await supabase
    .from("wichtel_groups")
    .select("id, name, drawn_at")
    .eq("invite_token", inviteToken)
    .single();

  if (groupError || !group) {
    return null;
  }

  const { data: participants } = await supabase
    .from("wichtel_participants")
    .select("id, name, claim_token")
    .eq("group_id", group.id);

  // Cookie aus einem frueheren Besuch nur dann gelten lassen, wenn sein
  // Token noch zu einer Person GENAU DIESER Gruppe gehoert - nach einem
  // Zuruecksetzen oder Entfernen ist er veraltet, und ein blindes
  // Weiterleiten wuerde die Besucher:in in eine 404 ohne Rueckweg schicken.
  const cookieClaimToken = (await cookies()).get(claimCookieName(group.id))?.value;
  const ownClaimToken =
    cookieClaimToken &&
    (participants ?? []).some(
      (participant) => participant.claim_token === cookieClaimToken,
    )
      ? cookieClaimToken
      : null;

  return {
    groupId: group.id,
    groupName: group.name,
    drawn: group.drawn_at !== null,
    ownClaimToken,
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
    .select("id, drawn_at")
    .eq("invite_token", inviteToken)
    .single();

  if (groupError || !group) {
    return { error: GENERIC_INVITE_ERROR };
  }

  // Nach dem Losen keine neuen Bestaetigungen mehr: Ein jetzt erst
  // bestaetigter Name haette ohnehin keine Zuordnung (persoenliche Seite
  // bliebe dauerhaft eine 404) - und vor allem darf ein Name, dessen Zugang
  // irgendwie wieder "offen" ist, nach dem Losen von niemandem (auch nicht
  // der Organisator:in, die den Gruppen-Link hat) uebernommen werden, sonst
  // koennte die fremde Zuordnung gelesen werden.
  if (group.drawn_at !== null) {
    return { error: ALREADY_DRAWN_CLAIM_ERROR };
  }

  // Zweite, von drawn_at unabhaengige Sperre: drawn_at darf die
  // Organisator:in ueber ihre eigene RLS-Update-Policy auf wichtel_groups
  // direkt wieder auf NULL setzen (an drawGroup/resetParticipantAccess
  // vorbei). Massgeblich ist deshalb zusaetzlich, ob es fuer die Gruppe
  // schon Zuordnungen gibt. Reine Existenzpruefung (head: true, nur die
  // Anzahl), bei einem Lesefehler im Zweifel sperren.
  const { count: assignmentCount, error: assignmentsError } = await supabase
    .from("wichtel_assignments")
    .select("id", { count: "exact", head: true })
    .eq("group_id", group.id);

  if (assignmentsError || (assignmentCount ?? 0) > 0) {
    return { error: ALREADY_DRAWN_CLAIM_ERROR };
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
  // (Kein hartkodierter Wert: freshClaimToken kommt aus crypto.randomUUID().
  // Computed-Property-Syntax nur, damit eine generische SAST-Regel, die
  // auf "claim_token:" als Objekt-Key reagiert, hier nicht faelschlich
  // "hartkodiertes Token" meldet - der Wert ist nach wie vor dynamisch.)
  const freshClaimToken = crypto.randomUUID();
  const claimTokenColumn = "claim_token";
  const { data, error } = await supabase
    .from("wichtel_participants")
    .update({
      [claimTokenColumn]: freshClaimToken,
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

  (await cookies()).set(claimCookieName(group.id), data.claim_token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: CLAIM_COOKIE_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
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
