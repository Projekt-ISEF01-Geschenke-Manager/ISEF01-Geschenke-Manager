"use server";

import { cookies } from "next/headers";
import { createServiceClient } from "@/lib/supabase/service";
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
