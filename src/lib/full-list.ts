import type { SupabaseClient } from "@supabase/supabase-js";
import { escapeHtml } from "@/lib/html";
import { formatBirthday, formatGiftDate } from "@/lib/format";
import { isValidHttpUrl } from "@/lib/url";

// A11 Gesamtliste: alle Personen mit ihren Ideen und frueheren Geschenken.
// Dieselben Daten nutzen die Seite /dashboard/gesamtliste (Ansehen, Drucken)
// und der Download als eigenstaendige HTML-Datei (export/route.ts).

export type FullListIdea = {
  title: string;
  occasion: string | null;
  status: "offen" | "besorgt";
  // nur gesetzt, wenn isValidHttpUrl - sonst null
  link: string | null;
  note: string | null;
};

// Fruehere Geschenke bewusst ohne Link (Entscheidung zu A11).
export type FullListPastGift = {
  title: string;
  occasion: string | null;
  // schon lesbar formatiert, z. B. "14. November 2026"
  date: string | null;
  note: string | null;
};

export type FullListPerson = {
  id: string;
  name: string;
  birthday: string | null;
  interests: string[];
  notes: string | null;
  ideas: FullListIdea[];
  pastGifts: FullListPastGift[];
};

// Zeilen so, wie Supabase sie liefert.
export type PersonRow = {
  id: string;
  name: string;
  birthday_day: number | null;
  birthday_month: number | null;
  birthday_year: number | null;
  interests: string[] | null;
  notes: string | null;
};

export type GiftRow = {
  person_id: string;
  title: string;
  description: string | null;
  link: string | null;
  status: string;
  gift_date: string | null;
  created_at: string;
  occasions: { name: string } | null;
};

// Reine Funktion ohne Datenbank, damit Sortierung und Aufteilung testbar
// sind (full-list.test.ts).
// - Personen alphabetisch (deutsche Sortierung, Gross/klein egal)
// - Ideen (idea/purchased) nach created_at aufsteigend
// - Fruehere Geschenke (given) nach gift_date absteigend, ohne Datum ans Ende
export function buildFullList(personRows: PersonRow[], giftRows: GiftRow[]): FullListPerson[] {
  return [...personRows]
    .sort((a, b) => a.name.localeCompare(b.name, "de", { sensitivity: "base" }))
    .map((person) => {
      const own = giftRows.filter((gift) => gift.person_id === person.id);

      const ideas = own
        .filter((gift) => gift.status === "idea" || gift.status === "purchased")
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map(
          (gift): FullListIdea => ({
            title: gift.title,
            occasion: gift.occasions?.name ?? null,
            status: gift.status === "purchased" ? "besorgt" : "offen",
            link: gift.link && isValidHttpUrl(gift.link) ? gift.link : null,
            note: gift.description,
          }),
        );

      const pastGifts = own
        .filter((gift) => gift.status === "given")
        .sort((a, b) => {
          if (!a.gift_date) return 1;
          if (!b.gift_date) return -1;
          return b.gift_date.localeCompare(a.gift_date);
        })
        .map(
          (gift): FullListPastGift => ({
            title: gift.title,
            occasion: gift.occasions?.name ?? null,
            date: gift.gift_date ? formatGiftDate(gift.gift_date) : null,
            note: gift.description,
          }),
        );

      return {
        id: person.id,
        name: person.name,
        birthday: formatBirthday(person.birthday_day, person.birthday_month, person.birthday_year),
        interests: person.interests ?? [],
        notes: person.notes,
        ideas,
        pastGifts,
      };
    });
}

// Supabase (PostgREST) liefert pro Abfrage hoechstens 1000 Zeilen und
// schneidet den Rest ohne Fehlermeldung ab. Deshalb wird in Seiten genau
// dieser Groesse geladen, bis eine Seite kuerzer ist (= Tabelle zu Ende).
export const FULL_LIST_PAGE_SIZE = 1000;

// Eigene Fehlerklasse, damit Seite und Download gezielt nur diesen Fall
// abfangen (und z. B. den Redirect von requireUser nicht verschlucken).
export class FullListLoadError extends Error {
  constructor(table: string) {
    super(`Gesamtliste: Tabelle "${table}" konnte nicht geladen werden`);
    this.name = "FullListLoadError";
  }
}

// Laedt alle Zeilen einer Tabelle seitenweise. Stabile Sortierung nach id,
// damit zwischen den Seiten keine Zeile doppelt kommt oder fehlt. Fehler
// auf irgendeiner Seite -> Abbruch, nie eine halbe Liste. Protokolliert
// wird nur Tabelle + Supabase-Fehlermeldung, keine Nutzerdaten.
async function fetchAllRows<T>(
  supabase: SupabaseClient,
  table: string,
  columns: string,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += FULL_LIST_PAGE_SIZE) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .order("id")
      .range(from, from + FULL_LIST_PAGE_SIZE - 1);

    if (error) {
      console.error(`Gesamtliste: Laden von "${table}" fehlgeschlagen:`, error.message);
      throw new FullListLoadError(table);
    }

    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < FULL_LIST_PAGE_SIZE) return rows;
  }
}

// Laedt Personen und Geschenke der eingeloggten Person. RLS sorgt dafuer,
// dass nur eigene Daten zurueckkommen. Wirft FullListLoadError, wenn eine
// Abfrage fehlschlaegt. Die Anzeige-Sortierung macht buildFullList.
export async function loadFullList(supabase: SupabaseClient): Promise<FullListPerson[]> {
  const people = await fetchAllRows<PersonRow>(
    supabase,
    "people",
    "id, name, birthday_day, birthday_month, birthday_year, interests, notes",
  );
  const gifts = await fetchAllRows<GiftRow>(
    supabase,
    "gifts",
    "person_id, title, description, link, status, gift_date, created_at, occasions(name)",
  );
  return buildFullList(people, gifts);
}

// Datum "heute" in deutscher Zeit - der Server (Vercel) laeuft in UTC und
// wuerde kurz nach Mitternacht sonst noch den Vortag liefern.
// display: "05.12.2026" (Seite/Datei), iso: "2026-12-05" (Dateiname)
export function fullListDate(now: Date): { display: string; iso: string } {
  return {
    display: now.toLocaleDateString("de-DE", {
      timeZone: "Europe/Berlin",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }),
    iso: now.toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" }),
  };
}

function ideaHtml(idea: FullListIdea): string {
  const meta = [idea.occasion ?? "Ohne Anlass", idea.status].map(escapeHtml).join(" · ");
  const link = idea.link
    ? `<br><a href="${escapeHtml(idea.link)}">${escapeHtml(idea.link)}</a>`
    : "";
  const note = idea.note ? `<br><span class="note">${escapeHtml(idea.note)}</span>` : "";
  return `<li><strong>${escapeHtml(idea.title)}</strong> <span class="meta">(${meta})</span>${link}${note}</li>`;
}

function pastGiftHtml(gift: FullListPastGift): string {
  const meta = [gift.occasion ?? "Ohne Anlass", gift.date]
    .filter((part): part is string => Boolean(part))
    .map(escapeHtml)
    .join(" · ");
  const note = gift.note ? `<br><span class="note">${escapeHtml(gift.note)}</span>` : "";
  return `<li><strong>${escapeHtml(gift.title)}</strong> <span class="meta">(${meta})</span>${note}</li>`;
}

function listHtml<T>(heading: string, items: T[], render: (item: T) => string, empty: string): string {
  const body =
    items.length > 0
      ? `<ul>${items.map(render).join("")}</ul>`
      : `<p class="meta">${escapeHtml(empty)}</p>`;
  return `<h3>${escapeHtml(heading)} (${items.length})</h3>${body}`;
}

function personHtml(person: FullListPerson): string {
  const facts = [
    person.birthday ? `Geburtstag: ${person.birthday}` : null,
    person.interests.length > 0 ? `Interessen: ${person.interests.join(", ")}` : null,
    person.notes ? `Notizen: ${person.notes}` : null,
  ]
    .filter((part): part is string => Boolean(part))
    .map((part) => `<p class="meta">${escapeHtml(part)}</p>`)
    .join("");
  return `<section>
<h2>${escapeHtml(person.name)}</h2>
${facts}
${listHtml("Ideen", person.ideas, ideaHtml, "Keine offenen Ideen.")}
${listHtml("Frühere Geschenke", person.pastGifts, pastGiftHtml, "Noch keine Geschenke festgehalten.")}
</section>`;
}

// Baut eine vollstaendige, eigenstaendige HTML-Datei: kein JavaScript,
// keine Dateien von aussen, Gestaltung direkt im <style>-Block. Dadurch
// laesst sie sich speichern, per Doppelklick oeffnen und sauber drucken.
// Jeder Wert aus der Datenbank laeuft durch escapeHtml (QA5).
// Zusaetzlich verbietet ein CSP-Meta-Tag Skripte und externe Inhalte.
export function renderFullListHtml(
  people: FullListPerson[],
  options: { generatedOn: string },
): string {
  const count = `${people.length} ${people.length === 1 ? "Person" : "Personen"}`;
  const body =
    people.length > 0
      ? people.map(personHtml).join("\n")
      : '<p class="meta">Noch keine Personen angelegt.</p>';

  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<!-- Defense in Depth (QA5): die Datei darf nichts laden und kein Skript
     ausfuehren - nur der eigene style-Block ist erlaubt. Greift auch,
     wenn die gespeicherte Datei spaeter per Doppelklick geoeffnet wird. -->
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Giftwise – Gesamtliste</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; color: #1a1a1a; background: #fff; max-width: 800px; margin: 0 auto; padding: 24px; line-height: 1.45; }
  h1 { font-size: 24px; margin: 0 0 4px; }
  h2 { font-size: 19px; margin: 0 0 4px; }
  h3 { font-size: 15px; margin: 14px 0 4px; }
  section { border-top: 1px solid #ccc; padding: 16px 0; break-inside: avoid; }
  ul { margin: 0; padding-left: 20px; }
  li { margin: 4px 0; overflow-wrap: anywhere; }
  .meta, .note { color: #444; font-size: 13px; margin: 2px 0; }
  a { color: #1a4f8b; }
  @media print {
    body { padding: 0; max-width: none; color: #000; }
    a { color: #000; }
  }
</style>
</head>
<body>
<h1>Gesamtliste</h1>
<p class="meta">Giftwise · Stand: ${escapeHtml(options.generatedOn)} · ${count}</p>
${body}
</body>
</html>`;
}
