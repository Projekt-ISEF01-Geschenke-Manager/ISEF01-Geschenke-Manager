"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { MAX_GIFT_TASK_TITLE_LENGTH } from "@/lib/gift-task";
import { userErrorMessage } from "@/lib/user-error";

export type GiftTaskFormState = { error?: string; success?: boolean } | undefined;

// Server Actions sind als Endpunkte aufrufbar - formData.get() kann null oder
// eine File liefern (siehe gifts.ts).
function formString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

// giftId wird per bind() vorne angehaengt (wie updateGift in gifts.ts).
export async function addGiftTask(
  giftId: string,
  _prevState: GiftTaskFormState,
  formData: FormData,
): Promise<GiftTaskFormState> {
  const title = formString(formData.get("title"));

  if (!title) {
    return { error: "Bitte gib eine Aufgabe ein." };
  }
  if (title.length > MAX_GIFT_TASK_TITLE_LENGTH) {
    return {
      error: `Die Aufgabe darf höchstens ${MAX_GIFT_TASK_TITLE_LENGTH} Zeichen lang sein.`,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Bitte melde dich erneut an." };
  }

  // RLS: die Insert-Policy lehnt fremde gift_ids ab.
  const { error } = await supabase.from("gift_tasks").insert({
    user_id: user.id,
    gift_id: giftId,
    title,
  });

  if (error) {
    return { error: userErrorMessage(error.message, "Die Aufgabe konnte nicht gespeichert werden.") };
  }

  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function toggleGiftTask(taskId: string, done: boolean) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("gift_tasks")
    .update({ done })
    .eq("id", taskId);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/dashboard", "layout");
}

export async function deleteGiftTask(
  taskId: string,
): Promise<{ error?: string } | undefined> {
  const supabase = await createClient();
  const { error } = await supabase.from("gift_tasks").delete().eq("id", taskId);

  if (error) {
    return { error: userErrorMessage(error.message, "Die Aufgabe konnte nicht gelöscht werden.") };
  }

  revalidatePath("/dashboard", "layout");
}
