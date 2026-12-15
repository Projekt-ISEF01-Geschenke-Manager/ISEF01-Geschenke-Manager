"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { drawAssignments } from "@/lib/wichtel-draw";
import { userErrorMessage } from "@/lib/user-error";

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
// Detail"). Einzige Ausnahmen: drawGroup() unten schreibt (Insert) in
// "wichtel_assignments" - das ist notwendig, um die Zuordnung ueberhaupt
// anzulegen -, und resetParticipantAccess() prueft nur, OB es fuer die
// Gruppe schon Zuordnungen gibt (Anzahl per head: true, keine Zeilen). An keiner Stelle - auch nicht in drawGroup() - wird "giver_id"/
// "receiver_id" je wieder ausgelesen oder zurueckgegeben; die Organisator:in
// bekommt ausschliesslich Erfolg/Fehlschlag zu sehen, nie wer wen beschenkt.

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
      error: userErrorMessage(groupError?.message, "Gruppe konnte nicht angelegt werden."),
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
      return { error: userErrorMessage(participantsError.message), values };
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
    return { error: userErrorMessage(error.message) };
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
    return { error: userErrorMessage(error.message) };
  }

  revalidatePath(`/dashboard/wichteln/${groupId}`);
  return undefined;
}

// Design-Doc: Ausschlüsse sind "editierbar nur vor dem Losen, danach
// festgeschrieben" - dieselbe Sperre wie FROZEN_ROSTER_ERROR oben, nur mit
// eigenem Text, weil sich die Fehlermeldung auf Ausschlüsse statt auf die
// Teilnehmerliste bezieht.
const EXCLUSIONS_FROZEN_ERROR =
  "Ausschlüsse können nach dem Losen nicht mehr geändert werden.";

export async function addExclusion(
  groupId: string,
  participantAId: string,
  participantBId: string,
): Promise<{ error?: string } | undefined> {
  const { supabase } = await requireUser();

  const group = await loadOwnedGroup(supabase, groupId);
  if (!group) {
    return { error: FOREIGN_GROUP_ERROR };
  }
  if (group.drawnAt !== null) {
    return { error: EXCLUSIONS_FROZEN_ERROR };
  }

  if (participantAId === participantBId) {
    return { error: "Eine Person kann nicht sich selbst ausschließen." };
  }

  const service = createServiceClient();

  // Bidirektionale Duplikat-Prüfung (Ruling aus einer früheren Review,
  // siehe Task-Brief): (A,B) und (B,A) sind für drawAssignments() dasselbe
  // Paar - es prüft ohnehin in beide Richtungen -, würden als zwei
  // getrennte Zeilen in der Admin-Oberfläche aber wie ein verwirrendes
  // Duplikat aussehen. Deshalb hier alle bestehenden Ausschlüsse der Gruppe
  // laden und in beide Richtungen auf einen Treffer prüfen, BEVOR ein
  // zweiter, richtungsverkehrter Insert für dasselbe Paar passieren kann.
  const { data: existingExclusions } = await service
    .from("wichtel_exclusions")
    .select("id, participant_a_id, participant_b_id")
    .eq("group_id", groupId);

  const alreadyExists = (existingExclusions ?? []).some(
    (exclusion) =>
      (exclusion.participant_a_id === participantAId &&
        exclusion.participant_b_id === participantBId) ||
      (exclusion.participant_a_id === participantBId &&
        exclusion.participant_b_id === participantAId),
  );
  if (alreadyExists) {
    return { error: "Dieser Ausschluss besteht schon." };
  }

  const { error } = await service.from("wichtel_exclusions").insert({
    group_id: groupId,
    participant_a_id: participantAId,
    participant_b_id: participantBId,
  });

  if (error) {
    return { error: userErrorMessage(error.message) };
  }

  revalidatePath(`/dashboard/wichteln/${groupId}`);
  return undefined;
}

export async function removeExclusion(
  groupId: string,
  exclusionId: string,
): Promise<{ error?: string } | undefined> {
  const { supabase } = await requireUser();

  const group = await loadOwnedGroup(supabase, groupId);
  if (!group) {
    return { error: FOREIGN_GROUP_ERROR };
  }
  if (group.drawnAt !== null) {
    return { error: EXCLUSIONS_FROZEN_ERROR };
  }

  const service = createServiceClient();

  // Der group_id-Filter im selben delete()-Aufruf wie die exclusionId ist
  // das, was verhindert, dass eine exclusionId aus einer fremden Gruppe
  // getroffen wird (gleiches Prinzip wie removeParticipant oben).
  const { error } = await service
    .from("wichtel_exclusions")
    .delete()
    .eq("id", exclusionId)
    .eq("group_id", groupId);

  if (error) {
    return { error: userErrorMessage(error.message) };
  }

  revalidatePath(`/dashboard/wichteln/${groupId}`);
  return undefined;
}

const MIN_PARTICIPANTS_FOR_DRAW = 3;
const NOT_ENOUGH_PARTICIPANTS_ERROR =
  "Mindestens 3 bestätigte Teilnehmer:innen werden zum Auslosen benötigt.";
const ALREADY_DRAWN_ERROR = "Diese Gruppe wurde schon ausgelost.";
const UNSOLVABLE_EXCLUSIONS_ERROR =
  "Mit diesen Ausschlüssen nicht lösbar, bitte Ausschlüsse reduzieren.";
// Bei genau 3 Personen gibt es nur zwei mögliche Ringe (A→B→C→A und
// A→C→B→A); schon ein einziges Ausschlusspaar zerstört beide (#271).
const UNSOLVABLE_THREE_ERROR =
  "Bei genau 3 Teilnehmer:innen ist jeder Ausschluss unlösbar. Entferne den Ausschluss oder lade mindestens eine weitere Person ein.";

export async function drawGroup(
  groupId: string,
): Promise<{ error?: string; success?: boolean } | undefined> {
  const { supabase } = await requireUser();

  const group = await loadOwnedGroup(supabase, groupId);
  if (!group) {
    return { error: FOREIGN_GROUP_ERROR };
  }
  if (group.drawnAt !== null) {
    return { error: ALREADY_DRAWN_ERROR };
  }

  const service = createServiceClient();

  // Nur bestätigte Teilnehmer:innen (claim_token gesetzt) dürfen ausgelost
  // werden - wer noch nicht über den Einladungslink bestätigt hat, bekommt
  // auch keine Zuordnung. Filterung bewusst in JS statt über ein weiteres
  // .not("claim_token", "is", null) in der Query - eine Spalte mehr im
  // ohnehin schon vorhandenen Select, kein zusätzlicher Query-Baustein.
  const { data: participantsData } = await service
    .from("wichtel_participants")
    .select("id, claim_token")
    .eq("group_id", groupId);

  const confirmedParticipantIds = (participantsData ?? [])
    .filter((participant) => participant.claim_token !== null)
    .map((participant) => participant.id);

  if (confirmedParticipantIds.length < MIN_PARTICIPANTS_FOR_DRAW) {
    return { error: NOT_ENOUGH_PARTICIPANTS_ERROR };
  }

  // Fehlschlag hier NICHT stillschweigend als "keine Ausschlüsse" behandeln
  // (anders als beim Teilnehmer-Read oben, wo ein Fehler ohnehin über die
  // "weniger als 3"-Pruefung abgefangen wuerde) - sonst würde mit einer
  // leeren Ausschlussliste gelost und ein Paar, das die Organisator:in
  // bewusst ausgeschlossen hat (z. B. Partner:innen), könnte sich gegenseitig
  // ziehen. Einmal gelost/gesperrt gibt es dafür keinen Weg zurück, also vor
  // drawAssignments()/der Sperre abbrechen, nicht erst danach.
  const { data: exclusionsData, error: exclusionsError } = await service
    .from("wichtel_exclusions")
    .select("id, participant_a_id, participant_b_id")
    .eq("group_id", groupId);

  if (exclusionsError) {
    return { error: userErrorMessage(exclusionsError.message) };
  }

  const exclusionPairs: Array<[string, string]> = (exclusionsData ?? []).map(
    (exclusion) => [exclusion.participant_a_id, exclusion.participant_b_id],
  );

  const assignments = drawAssignments(confirmedParticipantIds, exclusionPairs);
  if (!assignments) {
    return {
      error:
        confirmedParticipantIds.length === MIN_PARTICIPANTS_FOR_DRAW && exclusionPairs.length > 0
          ? UNSOLVABLE_THREE_ERROR
          : UNSOLVABLE_EXCLUSIONS_ERROR,
    };
  }

  // Atomare Sperre, genau wie claimParticipant (wichteln-public.ts):
  // is("drawn_at", null) im selben Update wie der eq()-Filter verhindert,
  // dass zwei parallele Auslose-Anfragen (z. B. Doppelklick) dieselbe
  // Gruppe zweimal auslosen - ein vorheriges Lesen+Schreiben von drawn_at
  // wäre hier angreifbar. Kein eigener Datenbank-Trigger/-Funktion nötig,
  // diese Sperre übernimmt deren Rolle. Zeitstempel einmal in eine Variable
  // ziehen (nicht zweimal new Date() aufrufen) - dieselbe Zeichenkette wird
  // unten als Scope-Filter der kompensierenden Rueckgaengig-Machung
  // gebraucht, falls der anschließende Insert fehlschlägt.
  const drawnAtTimestamp = new Date().toISOString();
  const { data: locked } = await service
    .from("wichtel_groups")
    .update({ drawn_at: drawnAtTimestamp })
    .eq("id", groupId)
    .is("drawn_at", null)
    .select("id")
    .single();

  if (!locked) {
    return { error: ALREADY_DRAWN_ERROR };
  }

  // Ein einziger Insert mit allen Zeilen aus drawAssignments() - niemals
  // einzeln, niemals mit anschließendem .select() der eingefügten Zeilen:
  // giver_id/receiver_id dürfen an dieser Stelle nicht in den Rückgabewert
  // dieser Funktion gelangen (siehe Sicherheits-Kommentar oben in dieser
  // Datei).
  const { error: assignmentsError } = await service.from("wichtel_assignments").insert(
    assignments.map((assignment) => ({
      group_id: groupId,
      giver_id: assignment.giverId,
      receiver_id: assignment.receiverId,
    })),
  );

  if (assignmentsError) {
    // Kompensierende Rueckgaengig-Machung der Sperre: ohne diese wäre die
    // Gruppe dauerhaft in einem Zustand "ausgelost, aber ohne Zuordnungen"
    // gefangen - jeder weitere drawGroup()-Aufruf würde sofort
    // ALREADY_DRAWN_ERROR liefern, und Teilnehmerliste/Ausschlüsse sind ab
    // drawn_at bereits eingefroren (Task 8), also kein anderer Weg zurück
    // außer deleteGroup() (löscht die ganze Gruppe). Der eq("drawn_at", ...)-
    // Filter mit dem GENAUEN, oben gesetzten Zeitstempel (nicht nur
    // eq("id", groupId)) verhindert, dass dieser Aufruf je eine Sperre
    // aufhebt, die zwischenzeitlich ein anderer, später erfolgreicher Aufruf
    // gesetzt hat (hier praktisch ausgeschlossen, da sonst nichts drawn_at
    // setzt, aber korrektes Belt-and-Suspenders). Der urspruengliche Fehler
    // wird in jedem Fall zurückgegeben - auch wenn diese Rueckgaengig-
    // Machung selbst fehlschlägt, maskiert das nie den eigentlichen Fehler.
    await service
      .from("wichtel_groups")
      .update({ drawn_at: null })
      .eq("id", groupId)
      .eq("drawn_at", drawnAtTimestamp);

    return { error: userErrorMessage(assignmentsError.message) };
  }

  revalidatePath(`/dashboard/wichteln/${groupId}`);
  return { success: true };
}

const RESET_AFTER_DRAW_ERROR =
  "Der Zugang kann nach dem Losen nicht mehr zurückgesetzt werden.";

export async function resetParticipantAccess(
  groupId: string,
  participantId: string,
): Promise<{ error?: string } | undefined> {
  const { supabase } = await requireUser();

  const group = await loadOwnedGroup(supabase, groupId);
  if (!group) {
    return { error: FOREIGN_GROUP_ERROR };
  }

  // Nach dem Losen gesperrt (bewusste Umkehr der ursprünglichen Planung,
  // siehe Design-Doc "Zugang zurücksetzen"): Ein Zurücksetzen macht den
  // Namen auf dem einen, öffentlichen Gruppen-Link wieder "offen" - und
  // genau diesen Link hat die Organisator:in selbst. Sie könnte den Namen
  // danach selbst bestätigen und so die echte Zuordnung dieser Person
  // lesen (wichtel_assignments hängt an der stabilen participant_id, nicht
  // am Claim-Token). Das widerspricht der zentralen Zusage des Features
  // ("nicht einmal die Organisator:in sieht fremde Zuordnungen") und hat
  // Vorrang vor dem Rettungsweg "Link verloren" nach dem Losen. Prüfung
  // bewusst VOR dem Service-Client.
  if (group.drawnAt !== null) {
    return { error: RESET_AFTER_DRAW_ERROR };
  }

  const service = createServiceClient();

  // Zweite, von drawn_at unabhaengige Sperre: drawn_at liegt in
  // wichtel_groups, und die darf die Organisator:in per eigener RLS-Policy
  // ("wichtel_groups_update_own") direkt aendern - also auch nach dem Losen
  // wieder auf NULL setzen, an dieser Action vorbei. Massgeblich ist deshalb
  // zusaetzlich, ob es fuer die Gruppe schon Zuordnungen gibt. Reine
  // Existenzpruefung (head: true, nur die Anzahl) - giver_id/receiver_id
  // werden dabei nicht gelesen. Bei einem Lesefehler im Zweifel sperren.
  const { count: assignmentCount, error: assignmentsError } = await service
    .from("wichtel_assignments")
    .select("id", { count: "exact", head: true })
    .eq("group_id", groupId);

  if (assignmentsError || (assignmentCount ?? 0) > 0) {
    return { error: RESET_AFTER_DRAW_ERROR };
  }

  // Bewusst kein .select() auf das Ergebnis dieses Updates - der (ohnehin
  // überschriebene) alte claim_token-Wert darf an keiner Stelle im
  // Rückgabewert dieser Funktion landen. wichtel_wishes und eine eventuell
  // vorhandene wichtel_assignments-Zeile hängen an der stabilen
  // participant_id, nicht am Claim-Token, und bleiben deshalb unberührt -
  // diese Funktion fasst beide Tabellen gar nicht erst an.
  const { error } = await service
    .from("wichtel_participants")
    .update({ claim_token: null, claimed_at: null })
    .eq("id", participantId)
    .eq("group_id", groupId);

  if (error) {
    return { error: userErrorMessage(error.message) };
  }

  revalidatePath(`/dashboard/wichteln/${groupId}`);
  return undefined;
}

export async function deleteGroup(groupId: string): Promise<void> {
  const { supabase } = await requireUser();

  // Die Lösch-Operation selbst (über den authentifizierten Client) ist die
  // Zugehörigkeits-Prüfung: RLS auf wichtel_groups (user_id = auth.uid())
  // lässt eine fremde groupId gar nicht erst treffen - kein Treffer, keine
  // Zeile gelöscht, .single() liefert dann null/Fehler und es wird nicht
  // redirectet. on delete cascade (Migration) räumt wichtel_participants/
  // _exclusions/_wishes/_assignments der Gruppe automatisch mit auf.
  const { data } = await supabase
    .from("wichtel_groups")
    .delete()
    .eq("id", groupId)
    .select("id")
    .single();

  if (!data) {
    return;
  }

  revalidatePath("/dashboard/wichteln");
  redirect("/dashboard/wichteln");
}
