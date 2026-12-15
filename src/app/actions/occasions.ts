"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { SYSTEM_OCCASION_NAMES } from "@/lib/occasion-constants";
import { userErrorMessage } from "@/lib/user-error";

// Server Actions sind als Endpunkte aufrufbar, nicht nur ueber das eigene
// Formular - formData.get() kann daher null oder eine File liefern statt
// des erwarteten Strings, siehe people.ts.
function formString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export type OccasionFormState =
  | {
      error?: string;
      success?: boolean;
      values?: { name: string; day: string; month: string };
    }
  | undefined;

type ParsedOccasion = {
  name: string;
  recurringDay: number;
  recurringMonth: number;
};

function parseOccasionFields(
  formData: FormData,
):
  | { error: string; values: NonNullable<OccasionFormState>["values"] }
  | { values: NonNullable<OccasionFormState>["values"]; data: ParsedOccasion } {
  const name = formString(formData.get("name"));
  const dayRaw = formString(formData.get("day"));
  const monthRaw = formString(formData.get("month"));

  const values = { name, day: dayRaw, month: monthRaw };

  if (!name) {
    return { error: "Bitte gib einen Namen ein.", values };
  }

  if (SYSTEM_OCCASION_NAMES.some((n) => n.toLowerCase() === name.toLowerCase())) {
    return { error: "Dieser Name ist reserviert.", values };
  }

  if (!dayRaw || !monthRaw) {
    return { error: "Bitte Tag und Monat angeben.", values };
  }

  const month = Number(monthRaw);
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { error: "Der Monat muss zwischen 1 und 12 liegen.", values };
  }

  const day = Number(dayRaw);
  if (!Number.isInteger(day) || day < 1 || day > DAYS_IN_MONTH[month - 1]) {
    return { error: "Dieser Tag gibt es in diesem Monat nicht.", values };
  }

  return {
    values,
    data: { name, recurringDay: day, recurringMonth: month },
  };
}

function toOccasionRecord(data: ParsedOccasion) {
  return {
    name: data.name,
    recurring_day: data.recurringDay,
    recurring_month: data.recurringMonth,
  };
}

async function nameAlreadyExists(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  name: string,
  excludeOccasionId?: string,
): Promise<boolean> {
  const query = supabase.from("occasions").select("name").eq("user_id", userId);
  const { data } = excludeOccasionId
    ? await query.neq("id", excludeOccasionId)
    : await query;

  const normalized = name.trim().toLowerCase();
  return (data ?? []).some(
    (row: { name: string }) => row.name.trim().toLowerCase() === normalized,
  );
}

export async function createOccasion(
  _prevState: OccasionFormState,
  formData: FormData,
): Promise<OccasionFormState> {
  const parsed = parseOccasionFields(formData);
  if ("error" in parsed) {
    return parsed;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Bitte melde dich erneut an.", values: parsed.values };
  }

  if (await nameAlreadyExists(supabase, user.id, parsed.data.name)) {
    return { error: "Diesen Anlass gibt es schon.", values: parsed.values };
  }

  const { error } = await supabase
    .from("occasions")
    .insert({ user_id: user.id, ...toOccasionRecord(parsed.data) });

  if (error) {
    return { error: userErrorMessage(error.message, "Der Anlass konnte nicht gespeichert werden."), values: parsed.values };
  }

  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function updateOccasion(
  occasionId: string,
  _prevState: OccasionFormState,
  formData: FormData,
): Promise<OccasionFormState> {
  const parsed = parseOccasionFields(formData);
  const values = parsed.values;

  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("occasions")
    .select("name")
    .eq("id", occasionId)
    .single();

  if (!existing) {
    return { error: "Anlass nicht gefunden.", values };
  }

  if (SYSTEM_OCCASION_NAMES.some((n) => n.toLowerCase() === existing.name.toLowerCase())) {
    return { error: "Dieser Anlass kann nicht bearbeitet werden.", values };
  }

  if ("error" in parsed) {
    return parsed;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Bitte melde dich erneut an.", values: parsed.values };
  }

  if (await nameAlreadyExists(supabase, user.id, parsed.data.name, occasionId)) {
    return { error: "Diesen Anlass gibt es schon.", values: parsed.values };
  }

  const { error } = await supabase
    .from("occasions")
    .update(toOccasionRecord(parsed.data))
    .eq("id", occasionId);

  if (error) {
    return { error: userErrorMessage(error.message, "Der Anlass konnte nicht gespeichert werden."), values: parsed.values };
  }

  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export type DeleteOccasionState = { error?: string } | undefined;

// gifts.occasion_id hat "on delete set null" (siehe initial_schema.sql) -
// Geschenke/Ideen mit diesem Anlass bleiben erhalten, verlieren nur die
// Zuordnung. RLS stellt sicher, dass nur der eigene Anlass geloescht werden
// kann, auch falls occasionId manipuliert wird.
export async function deleteOccasion(
  occasionId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  prevState?: DeleteOccasionState,
): Promise<DeleteOccasionState> {
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("occasions")
    .select("name")
    .eq("id", occasionId)
    .single();

  if (!existing) {
    return { error: "Anlass nicht gefunden." };
  }

  if (SYSTEM_OCCASION_NAMES.some((n) => n.toLowerCase() === existing.name.toLowerCase())) {
    return { error: "Dieser Anlass kann nicht gelöscht werden." };
  }

  const { error } = await supabase.from("occasions").delete().eq("id", occasionId);

  if (error) {
    return { error: userErrorMessage(error.message, "Der Anlass konnte nicht gelöscht werden.") };
  }

  revalidatePath("/dashboard", "layout");
}
