"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

// Admin-Server-Actions für die Organisator:in einer Wichtel-Gruppe
// (eingeloggt, "/dashboard/wichteln/..."). Wichtiger Unterschied zu
// wichteln-public.ts: dort gibt es keine eingeloggte Nutzer:in, hier schon -
// trotzdem laufen "wichtel_participants"/"wichtel_exclusions"/
// "wichtel_wishes" NIEMALS über den authentifizierten Client, auch nicht für
// die eigene Organisator:in. Diese vier Tabellen haben bewusst keine
// RLS-Policy für die Rolle "authenticated" (siehe Migration
// 20261129120000_wichteln_schema.sql) - ein authentifizierter Select/Insert
// darauf liefert schlicht nichts/einen RLS-Fehler. Einzig "wichtel_groups"
// hat eine echte, auf user_id gescopte RLS-Policy - lesend (listGroups,
// getGroupProgress, die Zugehörigkeits-Prüfung in add-/removeParticipant)
// läuft das deshalb immer über requireUser().supabase. Die einzige Ausnahme
// ist der Insert in createGroup: dort hängt der folgende Teilnehmer-Insert
// unmittelbar an der neu erzeugten group_id, und der muss ohnehin über den
// Service-Client laufen - beide Inserts bewusst über denselben Client, statt
// für einen einzigen zusammenhängenden Schreibvorgang zwei verschiedene
// Clients zu mischen. Sicherheitsrelevant ist das nicht: user_id kommt dabei
// ausschließlich aus dem per requireUser() geprüften user.id, nie aus
// formData (siehe dort).
//
// Das Muster bei den vier lesenden/löschenden Zugriffen, überall wiederholt:
// zuerst über requireUser().supabase prüfen, dass die übergebene groupId
// tatsächlich der aufrufenden user_id gehört (die RLS-Policy auf
// wichtel_groups übernimmt das automatisch - kein Treffer bei einer fremden
// groupId), und NUR wenn das bestätigt ist, mit dem Service-Role-Client auf
// die vier Kind-Tabellen zugreifen. So kann der Admin-Code
// "wichtel_assignments" oder claim_token gar nicht erst lesen, wenn er es
// nicht explizit anfragt - das ist der Kern der Sicherheits-Eigenschaft, auf
// der das ganze Feature beruht (siehe Design-Doc, Abschnitt "RLS / Zugriff im
// Detail").

function formString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

export type CreateGroupState =
  | {
      error?: string;
      values?: {
        name: string;
        budget: string;
        eventDate: string;
        participantNames: string;
      };
    }
  | undefined;

export async function createGroup(
  _prevState: CreateGroupState,
  formData: FormData,
): Promise<CreateGroupState> {
  const name = formString(formData.get("name"));
  const budget = formString(formData.get("budget"));
  const eventDate = formString(formData.get("eventDate"));
  const participantNamesRaw = formString(formData.get("participantNames"));

  const values = { name, budget, eventDate, participantNames: participantNamesRaw };

  if (!name) {
    return { error: "Bitte gib einen Namen für die Gruppe ein.", values };
  }

  // Mehrzeiliges Textfeld: eine Zeile pro Teilnehmer:in, leere Zeilen
  // (auch reine Leerzeichen) verwerfen, Rest trimmen.
  const participantNames = participantNamesRaw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  // Duplikate (Groß/Kleinschreibung ignorierend) ablehnen, BEVOR irgendein
  // Insert passiert - sonst würde die unique(group_id, name)-Constraint erst
  // beim zweiten Teilnehmer-Insert greifen, nachdem die Gruppe und die ersten
  // Namen schon angelegt wurden (halbfertiger Zustand).
  const seenNames = new Set<string>();
  for (const participantName of participantNames) {
    const key = participantName.toLowerCase();
    if (seenNames.has(key)) {
      return {
        error: `Der Name "${participantName}" wurde mehrfach angegeben.`,
        values,
      };
    }
    seenNames.add(key);
  }

  const { user } = await requireUser();

  // Service-Client auch für die Gruppe selbst (nicht requireUser().supabase):
  // Gruppen- und Teilnehmer-Insert gehören fachlich zusammen (die neue
  // group_id aus dem ersten Insert wird direkt für den zweiten gebraucht),
  // und der Teilnehmer-Insert muss ohnehin über den Service-Client laufen.
  // user_id kommt dabei ausschließlich aus dem per requireUser() geprüften,
  // serverseitigen user.id - nie aus formData.
  const supabase = createServiceClient();

  const { data: group, error: groupError } = await supabase
    .from("wichtel_groups")
    .insert({
      user_id: user.id,
      name,
      budget: budget || null,
      event_date: eventDate || null,
    })
    .select("id")
    .single();

  if (groupError || !group) {
    return {
      error: groupError?.message ?? "Gruppe konnte nicht angelegt werden.",
      values,
    };
  }

  if (participantNames.length > 0) {
    const { error: participantsError } = await supabase
      .from("wichtel_participants")
      .insert(
        participantNames.map((participantName) => ({
          group_id: group.id,
          name: participantName,
        })),
      );

    if (participantsError) {
      return { error: participantsError.message, values };
    }
  }

  revalidatePath("/dashboard/wichteln");
  redirect(`/dashboard/wichteln/${group.id}`);
}

export type GroupListEntry = { id: string; name: string; drawnAt: string | null };

export async function listGroups(): Promise<GroupListEntry[]> {
  const { supabase } = await requireUser();

  const { data } = await supabase
    .from("wichtel_groups")
    .select("id, name, drawn_at")
    .order("created_at", { ascending: false });

  return (data ?? []).map((group) => ({
    id: group.id,
    name: group.name,
    drawnAt: group.drawn_at,
  }));
}

export type GroupProgress = {
  id: string;
  name: string;
  budget: string | null;
  eventDate: string | null;
  inviteToken: string;
  drawnAt: string | null;
  participants: { id: string; name: string; claimed: boolean; wishCount: number }[];
  exclusions: { id: string; participantAId: string; participantBId: string }[];
};

export async function getGroupProgress(groupId: string): Promise<GroupProgress | null> {
  const { supabase } = await requireUser();

  // Zugehörigkeits-Prüfung über den authentifizierten Client: RLS auf
  // wichtel_groups filtert automatisch auf user_id = auth.uid() - eine
  // fremde groupId liefert hier schlicht keine Zeile, kein Unterscheiden
  // zwischen "existiert nicht" und "gehört jemand anderem" nötig/möglich.
  const { data: group, error: groupError } = await supabase
    .from("wichtel_groups")
    .select("id, name, budget, event_date, invite_token, drawn_at")
    .eq("id", groupId)
    .single();

  if (groupError || !group) {
    return null;
  }

  // Ab hier bestätigt: groupId gehört der aufrufenden user_id. Erst jetzt
  // der Service-Client für die vier Tabellen ohne RLS-Policy für
  // authenticated - und auch dann NUR die hier aufgeführten Spalten/
  // Tabellen. wichtel_assignments wird an keiner Stelle in dieser Datei
  // referenziert.
  const service = createServiceClient();

  const { data: participantsData } = await service
    .from("wichtel_participants")
    .select("id, name, claim_token")
    .eq("group_id", groupId);
  const participantsList = participantsData ?? [];

  // Wunschzahl separat zählen statt die Wünsche selbst zu laden (Design-Doc:
  // "Anzahl Wünsche je Person, Zahl nicht Inhalt") - wichtel_wishes hat
  // keine group_id-Spalte, daher über .in("participant_id", ...) auf die
  // bereits aufgelösten participant_ids dieser Gruppe eingeschränkt, statt
  // die Tabelle unbegrenzt/global zu laden (kein Wunschtitel/-link im
  // Select, also nichts Inhaltliches, das geleakt werden könnte). Ohne
  // Teilnehmer:innen gibt es nichts zu zählen - die Abfrage entfällt dann
  // ganz, statt ein leeres .in([]) zu schicken.
  const participantIds = participantsList.map((participant) => participant.id);
  const { data: wishesData } =
    participantIds.length > 0
      ? await service
          .from("wichtel_wishes")
          .select("participant_id")
          .in("participant_id", participantIds)
      : { data: [] as { participant_id: string }[] };
  const wishCountByParticipantId = new Map<string, number>();
  for (const wish of wishesData ?? []) {
    wishCountByParticipantId.set(
      wish.participant_id,
      (wishCountByParticipantId.get(wish.participant_id) ?? 0) + 1,
    );
  }

  const { data: exclusionsData } = await service
    .from("wichtel_exclusions")
    .select("id, participant_a_id, participant_b_id")
    .eq("group_id", groupId);

  return {
    id: group.id,
    name: group.name,
    budget: group.budget,
    eventDate: group.event_date,
    inviteToken: group.invite_token,
    drawnAt: group.drawn_at,
    participants: participantsList.map((participant) => ({
      id: participant.id,
      name: participant.name,
      // claim_token wird intern zu einem Boolean reduziert, bevor das
      // Ergebnis zurückgegeben wird - der Rohwert selbst taucht nie im
      // Rückgabewert auf (gleiches Prinzip wie getGroupForJoin in
      // wichteln-public.ts).
      claimed: participant.claim_token !== null,
      wishCount: wishCountByParticipantId.get(participant.id) ?? 0,
    })),
    exclusions: (exclusionsData ?? []).map((exclusion) => ({
      id: exclusion.id,
      participantAId: exclusion.participant_a_id,
      participantBId: exclusion.participant_b_id,
    })),
  };
}

// Gemeinsame Zugehörigkeits-Prüfung für addParticipant/removeParticipant:
// über den authentifizierten Client bestätigen, dass groupId der
// aufrufenden user_id gehört (gleiches Prinzip wie in getGroupProgress
// oben), BEVOR der Service-Client überhaupt angefasst wird. Liefert dabei
// gleich drawn_at mit - beide Aufrufer brauchen ihn direkt danach, um die
// Teilnehmerliste nach dem Losen zu sperren (siehe FROZEN_ROSTER_ERROR
// unten), ohne group_id dafür ein zweites Mal zu laden.
async function loadOwnedGroup(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  groupId: string,
): Promise<{ id: string; drawnAt: string | null } | null> {
  const { data: group, error } = await supabase
    .from("wichtel_groups")
    .select("id, drawn_at")
    .eq("id", groupId)
    .single();

  if (error || !group) {
    return null;
  }

  return { id: group.id, drawnAt: group.drawn_at };
}

const FOREIGN_GROUP_ERROR = "Diese Gruppe existiert nicht oder gehört dir nicht.";
// Design-Doc ("Admin-Dashboard /dashboard/wichteln"): Ausschlüsse sind
// "editierbar nur vor dem Losen, danach festgeschrieben" - dasselbe gilt für
// die Teilnehmerliste selbst. Ohne diese Sperre würde das Entfernen einer
// bereits ausgelosten Person deren wichtel_assignments-Zeile per
// on-delete-cascade stillschweigend mitlöschen (siehe Migration) - die
// Person, die sie gezogen hatte, stünde dann ohne Beschenkte:n da, ohne dass
// die Organisator:in davon erfährt.
const FROZEN_ROSTER_ERROR = "Die Teilnehmerliste ist nach dem Losen nicht mehr änderbar.";

export async function addParticipant(
  groupId: string,
  name: string,
): Promise<{ error?: string } | undefined> {
  const { supabase } = await requireUser();

  const group = await loadOwnedGroup(supabase, groupId);
  if (!group) {
    return { error: FOREIGN_GROUP_ERROR };
  }
  if (group.drawnAt !== null) {
    return { error: FROZEN_ROSTER_ERROR };
  }

  const trimmedName = name.trim();
  if (!trimmedName) {
    return { error: "Bitte gib einen Namen ein." };
  }

  const service = createServiceClient();

  // Duplikat (Groß/Kleinschreibung ignorierend) wie in createGroup ablehnen,
  // bevor ein Insert versucht wird - unique(group_id, name) in der DB wäre
  // zwar ein Backstop, würde aber nur eine generische DB-Fehlermeldung statt
  // der gezielten Nutzer:innen-Meldung liefern.
  const { data: existingParticipants } = await service
    .from("wichtel_participants")
    .select("id, name")
    .eq("group_id", groupId);

  const nameAlreadyTaken = (existingParticipants ?? []).some(
    (participant) => participant.name.toLowerCase() === trimmedName.toLowerCase(),
  );
  if (nameAlreadyTaken) {
    return { error: `Der Name "${trimmedName}" ist in dieser Gruppe schon vergeben.` };
  }

  const { error } = await service
    .from("wichtel_participants")
    .insert({ group_id: groupId, name: trimmedName });

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/dashboard/wichteln/${groupId}`);
  return undefined;
}

export async function removeParticipant(
  groupId: string,
  participantId: string,
): Promise<{ error?: string } | undefined> {
  const { supabase } = await requireUser();

  const group = await loadOwnedGroup(supabase, groupId);
  if (!group) {
    return { error: FOREIGN_GROUP_ERROR };
  }
  if (group.drawnAt !== null) {
    return { error: FROZEN_ROSTER_ERROR };
  }

  const service = createServiceClient();

  // Löscht unabhängig vom Bestätigungs-Status (claim_token wird hier an
  // keiner Stelle abgefragt) - bereits bestätigte und noch unbestätigte
  // Teilnehmer:innen laufen über denselben Pfad. Der group_id-Filter im
  // selben delete()-Aufruf wie die participantId ist das, was verhindert,
  // dass eine participantId aus einer fremden Gruppe getroffen wird.
  const { error } = await service
    .from("wichtel_participants")
    .delete()
    .eq("id", participantId)
    .eq("group_id", groupId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/dashboard/wichteln/${groupId}`);
  return undefined;
}
