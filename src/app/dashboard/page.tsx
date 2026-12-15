import { Mail } from "lucide-react";
import { connection } from "next/server";
import { requireUser } from "@/lib/supabase/server";
import { resendConfirmation } from "@/app/actions/auth";
import { PendingSubmitButton } from "@/components/pending-submit-button";
import { DashboardOverview, type UpcomingEntry } from "@/components/dashboard-overview";
import { type PersonCard } from "@/components/person-search-list";
import { type EditableOccasion } from "@/components/occasion-form";
import { SYSTEM_OCCASION_NAMES } from "@/lib/occasion-constants";
import { formatBirthday, monthName } from "@/lib/format";
import {
  CHRISTMAS_DAY,
  CHRISTMAS_MONTH,
  daysUntilNextOccurrence,
  formatDaysUntil,
  nextChristmasReminderDate,
} from "@/lib/upcoming";

export const instant = false;

// Geburtstage der naechsten 60 Tage + Weihnachten (Uebersicht-Wireframe
// Annotation 5). Gleiche Reichweite wie die geplante Monatsmail (A6).
const UPCOMING_WINDOW_DAYS = 60;

export default async function DashboardPage() {
  // Erzwingt einen frischen DashboardOverview-Zustand (Toast, Popups) bei
  // jedem echten Seitenaufruf: ohne den key behaelt die Client-Komponente
  // bei einer client-seitigen Navigation sonst ggf. ihren alten Zustand -
  // z. B. den "Person wurde hinzugefuegt"-Toast, falls man kurz danach zu
  // einer anderen Seite wechselt und (z. B. ueber deletePerson()
  // redirect()) schnell wieder auf /dashboard landet (Issue #167).
  // connection() vor crypto.randomUUID(), weil Cache Components zufaellige
  // Werte sonst als Build-Zeit-Wert einfrieren wuerde.
  await connection();
  const overviewKey = crypto.randomUUID();

  const { supabase, user } = await requireUser();

  const { data: people } = await supabase
    .from("people")
    .select("id, name, birthday_day, birthday_month, birthday_year, interests, reminders_enabled")
    .order("name");

  const { data: occasions } = await supabase
    .from("occasions")
    .select("id, name, recurring_day, recurring_month")
    .order("name");

  const customOccasions: EditableOccasion[] = (occasions ?? [])
    .filter(
      (o) => !SYSTEM_OCCASION_NAMES.includes(o.name as (typeof SYSTEM_OCCASION_NAMES)[number]),
    )
    .map((o) => ({
      id: o.id,
      name: o.name,
      recurringDay: o.recurring_day,
      recurringMonth: o.recurring_month,
    }));

  const { data: gifts } = await supabase
    .from("gifts")
    .select("person_id, status, occasion_id");

  const ideaCounts = new Map<string, number>();
  const purchasedCounts = new Map<string, number>();
  for (const gift of gifts ?? []) {
    if (gift.status === "given") continue; // frühere Geschenke sind keine Ideen
    const counts = gift.status === "purchased" ? purchasedCounts : ideaCounts;
    counts.set(gift.person_id, (counts.get(gift.person_id) ?? 0) + 1);
  }

  const today = new Date();
  const upcoming: UpcomingEntry[] = [];

  // Weihnachtsstatus (Wireframe-Annotation 6): von den Personen mit
  // mindestens einer Weihnachts-Idee, wie viele haben schon ein "besorgt"
  // markiertes Geschenk dafuer. Vorgezogen (lief vorher nach dem
  // upcoming-Aufbau), weil der "X Ideen"-Chip des Weihnachten-Eintrags in
  // der Anlässe-Liste dieselbe occasion-ID braucht.
  const weihnachtenId = occasions?.find((o) => o.name === "Weihnachten")?.id;
  const weihnachtenGifts = (gifts ?? []).filter((g) => g.occasion_id === weihnachtenId && g.status !== "given");
  const weihnachtenPurchasedByPerson = new Map<string, boolean>();
  for (const gift of weihnachtenGifts) {
    const alreadyPurchased = weihnachtenPurchasedByPerson.get(gift.person_id) ?? false;
    weihnachtenPurchasedByPerson.set(
      gift.person_id,
      alreadyPurchased || gift.status === "purchased",
    );
  }
  const weihnachtenPeopleCount = weihnachtenPurchasedByPerson.size;
  const weihnachtenPurchasedCount = [...weihnachtenPurchasedByPerson.values()].filter(
    Boolean,
  ).length;

  // Die Zeile darf nur erscheinen, wenn tatsaechlich noch eine Mail kommt
  // (siehe sendChristmasStatusOverview) - dieselben vier Bedingungen wie
  // dort: bestaetigte Adresse, nicht explizit abbestellt, kein
  // Test-Account, und mindestens eine Weihnachten-Person hat
  // reminders_enabled nicht auf false (sonst bliebe nach dem
  // people.reminders_enabled-Filter des Cron-Jobs niemand mehr uebrig,
  // dem die Mail-Zeilen gelten koennten).
  const remindersEnabledPeople = new Set(
    (people ?? []).filter((p) => p.reminders_enabled !== false).map((p) => p.id),
  );
  const hasEligibleWeihnachtenRecipient = [...weihnachtenPurchasedByPerson.keys()].some((id) =>
    remindersEnabledPeople.has(id),
  );
  const showNextReminder =
    !!user.email_confirmed_at &&
    user.user_metadata?.remind_christmas !== false &&
    user.app_metadata?.is_test_account !== true &&
    hasEligibleWeihnachtenRecipient;
  const nextReminder = nextChristmasReminderDate(today);
  const nextReminderText = showNextReminder
    ? `Nächste Erinnerung per E-Mail: ${nextReminder.day}. ${monthName(nextReminder.month)}, 8:00 Uhr`
    : null;

  for (const person of people ?? []) {
    if (!person.birthday_day || !person.birthday_month) continue;
    const daysUntil = daysUntilNextOccurrence(
      person.birthday_day,
      person.birthday_month,
      today,
    );
    if (daysUntil > UPCOMING_WINDOW_DAYS) continue;

    // Das Datum im Chip muss dasselbe sein wie das Ziel des Countdowns.
    const birthdayDate = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + daysUntil,
    );
    const ideaCount = ideaCounts.get(person.id) ?? 0;
    upcoming.push({
      key: `birthday-${person.id}`,
      day: birthdayDate.getDate(),
      month: person.birthday_month,
      daysUntil,
      title: person.name,
      subtitle: `Geburtstag · ${formatDaysUntil(daysUntil)}`,
      chip: `${ideaCount} ${ideaCount === 1 ? "Idee" : "Ideen"}`,
    });
  }

  const daysUntilChristmas = daysUntilNextOccurrence(CHRISTMAS_DAY, CHRISTMAS_MONTH, today);
  const christmasYear = new Date(
    today.getTime() + daysUntilChristmas * 24 * 60 * 60 * 1000,
  ).getFullYear();

  if (people && people.length > 0 && daysUntilChristmas <= UPCOMING_WINDOW_DAYS) {
    const giftCount = weihnachtenGifts.length;
    upcoming.push({
      key: "christmas",
      day: CHRISTMAS_DAY,
      month: CHRISTMAS_MONTH,
      daysUntil: daysUntilChristmas,
      title: "Weihnachten",
      subtitle: `${formatDaysUntil(daysUntilChristmas)} · ${people.length} ${people.length === 1 ? "Person" : "Personen"}`,
      chip: `${giftCount} ${giftCount === 1 ? "Idee" : "Ideen"}`,
    });
  }

  upcoming.sort((a, b) => a.daysUntil - b.daysUntil);

  const personCards: PersonCard[] = (people ?? []).map((person) => ({
    id: person.id,
    name: person.name,
    birthday: formatBirthday(
      person.birthday_day,
      person.birthday_month,
      person.birthday_year,
    ),
    interests: person.interests,
    ideaCount: ideaCounts.get(person.id) ?? 0,
    purchasedCount: purchasedCounts.get(person.id) ?? 0,
  }));

  return (
    // Verlauf unter Header/Nav, 260px lang (Referenz: Uebersicht.dc.html).
    <div
        className="flex flex-1 flex-col"
        style={{
          background: "linear-gradient(180deg, var(--bg-fade-top) 0px, var(--bg) 260px)",
        }}
      >
        <main className="mx-auto flex w-full max-w-[1140px] flex-1 flex-col gap-7 px-6 pt-8 pb-14 2xl:max-w-[1600px]">
          {!user.email_confirmed_at && (
            <div className="flex flex-wrap items-center justify-between gap-3 surface reveal rounded-xl px-4 py-3">
              <div className="flex items-center gap-3 text-sm text-text">
                <Mail className="h-5 w-5 shrink-0 text-accent" strokeWidth={2} />
                <span>
                  Bitte bestätige deine E-Mail-Adresse – erst dann schicken wir dir
                  Erinnerungen.
                </span>
              </div>
              <form action={resendConfirmation}>
                <PendingSubmitButton
                  className="btn btn-outline"
                  pendingLabel="Wird gesendet …"
                >
                  Erneut senden
                </PendingSubmitButton>
              </form>
            </div>
          )}
          <DashboardOverview
            key={overviewKey}
            people={(people ?? []).map((p) => ({ id: p.id, name: p.name }))}
            personCards={personCards}
            occasions={occasions ?? []}
            customOccasions={customOccasions}
            upcoming={upcoming}
            weihnachten={
              weihnachtenPeopleCount > 0
                ? {
                    year: christmasYear,
                    peopleCount: weihnachtenPeopleCount,
                    purchasedCount: weihnachtenPurchasedCount,
                    nextReminderText,
                  }
                : null
            }
          />
      </main>
    </div>
  );
}
