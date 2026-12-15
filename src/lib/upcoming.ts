// Weihnachten hat in der Datenbank keinen Datums-Wert (occasions speichert
// nur den Namen) - 24.12. ist hier bewusst als feste Konvention hinterlegt.
// Wird auch vom taeglichen convert-past-gifts-Job genutzt (#21/#26), um zu
// erkennen, wann Weihnachten vorbei ist.
export const CHRISTMAS_MONTH = 12;
export const CHRISTMAS_DAY = 24;

// Die drei Versandtage der Weihnachts-Statusmail (A7, #2) - gemeinsame
// Quelle fuer den Cron-Job (send-christmas-status.ts) und die
// Dashboard-Anzeige ("Naechste Erinnerung per E-Mail"), damit beide nie
// unterschiedliche Termine zeigen koennen.
export const CHRISTMAS_REMINDER_DATES: ReadonlyArray<{ month: number; day: number }> = [
  { month: 11, day: 1 },
  { month: 12, day: 1 },
  { month: 12, day: 15 },
];

// Naechster Versandtermin ab "from" - gleiches Jahresumbruch-Muster wie
// daysUntilNextOccurrence: pro Zieltag den naechsten Kandidaten bilden
// (dieses Jahr, oder naechstes Jahr falls der Tag dieses Jahr schon
// vorbei ist) und den fruehesten der drei zurueckgeben. Sind alle drei
// Termine der laufenden Saison vorbei, landet das automatisch beim 1.
// November des Folgejahres.
export function nextChristmasReminderDate(from: Date): { day: number; month: number } {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());

  let best: Date | null = null;
  for (const { month, day } of CHRISTMAS_REMINDER_DATES) {
    let candidate = new Date(today.getFullYear(), month - 1, day);
    if (candidate < today) {
      candidate = new Date(today.getFullYear() + 1, month - 1, day);
    }
    if (!best || candidate < best) {
      best = candidate;
    }
  }

  return { day: best!.getDate(), month: best!.getMonth() + 1 };
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

// Der 29.02. ist als Geburtstag und eigener Anlass erlaubt (people.ts,
// Migration), existiert aber nur in Schaltjahren. Ohne diese Abbildung
// wuerde new Date(2027, 1, 29) zum 1. Maerz, und ein Vergleich mit dem Tag
// 29 koennte in Nicht-Schaltjahren nie treffen (#268). Einheitliche
// Regel fuer alle Funktionen: in Nicht-Schaltjahren gilt der 28.02.
export function effectiveDay(year: number, month: number, day: number): number {
  return month === 2 && day === 29 && !isLeapYear(year) ? 28 : day;
}

// Naechstes Vorkommen eines Tag/Monat-Datums (Geburtstag, Weihnachten) ab
// "from", in ganzen Tagen. Liegt der Tag dieses Jahr schon in der
// Vergangenheit, wird das naechste Jahr genommen. Der 29.02. faellt in
// Nicht-Schaltjahren auf den 28.02. (effectiveDay).
export function daysUntilNextOccurrence(
  day: number,
  month: number,
  from: Date,
): number {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const year = today.getFullYear();
  let next = new Date(year, month - 1, effectiveDay(year, month, day));

  if (next < today) {
    next = new Date(year + 1, month - 1, effectiveDay(year + 1, month, day));
  }

  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((next.getTime() - today.getTime()) / msPerDay);
}

export function formatDaysUntil(days: number): string {
  if (days === 0) return "heute";
  if (days === 1) return "morgen";
  return `in ${days} Tagen`;
}

// Fand ein Tag/Monat-Datum (Geburtstag, Weihnachten) innerhalb der letzten
// "windowDays" Tage vor "today" statt? Gibt das exakte Datum zurueck (statt
// nur ja/nein), damit der aufrufende Code es direkt als gift_date
// uebernehmen kann. Ein Fenster statt nur "genau gestern", damit ein
// ausgefallener Cron-Lauf (#21/#26, convert-past-gifts) nicht dazu fuehrt,
// dass ein Anlass uebersehen wird - der Status-Filter (nur "purchased")
// macht einen erneuten Treffer an einem Folgetag ungefaehrlich (idempotent).
export function findRecentOccurrence(
  day: number,
  month: number,
  today: Date,
  windowDays = 3,
): Date | null {
  for (let i = 1; i <= windowDays; i++) {
    const past = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    if (
      past.getMonth() + 1 === month &&
      past.getDate() === effectiveDay(past.getFullYear(), month, day)
    ) {
      return past;
    }
  }
  return null;
}
