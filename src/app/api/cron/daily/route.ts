import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runDailyJobs, type DailyJob } from "@/lib/cron/daily-jobs";
import { deleteUnconfirmedAccounts } from "@/lib/cron/delete-unconfirmed-accounts";
import { convertPastGifts } from "@/lib/cron/convert-past-gifts";
import { sendBirthdayReminders } from "@/lib/cron/send-birthday-reminders";
import { sendChristmasStatusOverview } from "@/lib/cron/send-christmas-status";

// Taeglicher Zeitplaner (Vercel Cron, siehe vercel.json, #83). Einzelne
// Aufgaben werden hier nacheinander eingehaengt, sobald die jeweiligen
// Features umgesetzt sind.
const DAILY_JOBS: DailyJob[] = [
  { name: "delete-unconfirmed-accounts", run: deleteUnconfirmedAccounts },
  { name: "convert-past-gifts", run: convertPastGifts },
  { name: "send-birthday-reminders", run: sendBirthdayReminders },
  { name: "send-christmas-status", run: sendChristmasStatusOverview },
];

// Ohne gesetztes CRON_SECRET wird alles abgelehnt (sonst wuerde "Bearer
// undefined" passen); Vergleich in konstanter Zeit.
function isAuthorized(authHeader: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !authHeader) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authHeader);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results = await runDailyJobs(DAILY_JOBS);

  return NextResponse.json({ results });
}
