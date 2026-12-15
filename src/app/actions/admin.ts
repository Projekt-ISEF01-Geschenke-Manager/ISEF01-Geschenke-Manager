"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { removeUserGiftImages } from "@/lib/remove-user-gift-images";
import { normalizeAccountId } from "@/lib/account-id";

const USERS_PER_PAGE = 200;

export type AdminAccountRow = {
  id: string;
  email: string;
  createdAt: string;
  confirmed: boolean;
};

// Admin-Pruefung fuer beide Server Actions dieser Datei - delegiert
// bewusst an requireAdmin() aus server.ts (statt die Pruefung hier erneut
// mit einem eigenen throw nachzubauen), damit Nicht-Admins IMMER identisch
// behandelt werden, egal ob eingeloggt oder nicht: beide Faelle landen in
// requireAdmin() -> requireUser() -> redirect("/") (NEXT_REDIRECT), nie in
// einem unterscheidbaren Error. Ein eigener throw hier wuerde dagegen einen
// "eingeloggt, aber kein Admin"-Fall vom "gar nicht eingeloggt"-Fall
// unterscheidbar machen - genau das soll laut Plan (Global Constraint)
// nicht passieren.
// Gibt (anders als frueher) das Ergebnis von requireAdmin() durch, damit
// deleteAccount() an die eigene ID des aufrufenden Admins kommt (siehe dort).
async function assertAdmin() {
  return await requireAdmin();
}

// Laedt alle Konten ueber die Supabase Admin API (Service-Role-Client,
// gleiches Pagination-Muster wie deleteUnconfirmedAccounts()/
// sendChristmasStatusOverview()). Anders als die Cron-Jobs werden
// unbestaetigte Konten hier NICHT herausgefiltert, sondern mit
// confirmed:false angezeigt (#90: "bestaetigt ja/nein" als Spalte in der
// Admin-Uebersicht). Test-Accounts (#81) werden weiterhin ausgeblendet.
export async function listAllAccounts(): Promise<AdminAccountRow[]> {
  await assertAdmin();

  const supabase = createServiceClient();
  const accounts: AdminAccountRow[] = [];
  let page = 1;

  for (;;) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: USERS_PER_PAGE,
    });

    if (error) {
      throw new Error(`Nutzerliste konnte nicht geladen werden: ${error.message}`);
    }

    const users = data.users;
    if (users.length === 0) break;

    for (const user of users) {
      if (user.app_metadata?.is_test_account === true) continue;
      accounts.push({
        id: user.id,
        email: user.email ?? "",
        createdAt: user.created_at,
        confirmed: !!user.email_confirmed_at,
      });
    }

    page += 1;
  }

  return accounts;
}

export type DeleteAccountState = { error?: string } | undefined;

// Dritter Parameter (prevState von useActionState) wird nicht ausgewertet,
// muss aber fuer die Bindung an useActionState in der Signatur stehen
// (gleiches Muster wie deletePerson() in people.ts).
export async function deleteAccount(
  userId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  prevState?: DeleteAccountState,
): Promise<DeleteAccountState> {
  const { user } = await assertAdmin();

  // Admins duerfen sich nicht selbst aus der Liste loeschen: das wuerde die
  // eigenen people/occasions/gifts per Cascade mitloeschen, und waere der
  // aufrufende Admin der einzige, haette danach niemand mehr Zugriff auf
  // /admin (nur noch manuell behebbar ueber app_metadata.is_admin im
  // Supabase-Dashboard).
  const targetId = normalizeAccountId(userId);
  if (!targetId) return { error: "Ungültige Konto-ID." };
  if (targetId === user.id.toLowerCase()) {
    return { error: "Das eigene Konto kann hier nicht gelöscht werden." };
  }

  const supabase = createServiceClient();

  // Niemals einen unbestaetigten Pfad mit dem Service-Role-Key loeschen.
  const { data: target, error: targetError } = await supabase.auth.admin.getUserById(targetId);
  if (targetError || target?.user?.id.toLowerCase() !== targetId) {
    return { error: "Das Zielkonto konnte nicht bestätigt werden." };
  }

  // Die Storage-Policies pruefen den Marker aus der DB (nicht aus einem
  // moeglicherweise noch gueltigen JWT). Bei Fehler bleibt er fuer den
  // naechsten Loeschversuch bestehen; ohne Migration brechen wir hier ab.
  const { error: pendingError } = await supabase
    .from("account_deletion_pending")
    .upsert({ user_id: targetId }, { onConflict: "user_id", ignoreDuplicates: true });
  if (pendingError) {
    return { error: "Kontolöschung konnte nicht sicher vorbereitet werden." };
  }

  const images = await removeUserGiftImages(supabase, targetId);
  if (images.error) {
    return { error: "Die Bilder konnten nicht vollständig entfernt werden. Die Upload-Sperre bleibt aktiv. Bitte versuche die Kontolöschung erneut." };
  }

  const { error } = await supabase.auth.admin.deleteUser(targetId);

  if (error) {
    return { error: "Kontolöschung konnte nicht bestätigt werden. Falls das Konto weiterhin besteht, bleibt die Upload-Sperre aktiv. Bitte prüfe den Kontostand und versuche es gegebenenfalls erneut." };
  }

  // Neue autorisierte Uploads sind ab dem Marker gesperrt. Ein Upload,
  // der bereits vorher autorisiert war, kann trotzdem noch fertig werden.
  // Deshalb mindestens einmal nach der Auth-Loeschung erneut aufraeumen.
  const remaining = await removeUserGiftImages(supabase, targetId);
  if (remaining.error) {
    return { error: `Konto gelöscht, Bildbereinigung unvollständig. Bitte den Ordner gift-images/${targetId} im Supabase-Dashboard überprüfen.` };
  }

  revalidatePath("/admin");
}
