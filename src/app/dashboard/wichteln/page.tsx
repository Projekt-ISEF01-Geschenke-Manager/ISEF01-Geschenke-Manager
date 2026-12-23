import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { listGroups } from "@/app/actions/wichteln-admin";
import { WichtelGroupForm } from "@/components/wichtel-group-form";

export const instant = false;

// Uebersicht der Organisator:in ueber ihre Wichtel-Gruppen - gleiches
// Zwei-Spalten-Layout wie /dashboard/teilen (Erstellen-Bereich links,
// Liste rechts). listGroups() laeuft bereits ueber den authentifizierten
// Client (RLS auf wichtel_groups), requireUser() hier nur fuer den
// Seitenschutz selbst - sonst wuerde ein nicht eingeloggter Aufruf erst in
// listGroups() scheitern, statt sauber zur Login-Seite zu leiten.
export default async function WichtelnPage() {
  await requireUser();
  const groups = await listGroups();

  return (
    <main className="mx-auto flex w-full max-w-[1140px] flex-1 flex-col gap-7 px-6 pt-8 pb-14 2xl:max-w-[1600px]">
      <Link href="/dashboard" className="btn btn-secondary btn-sm w-fit">
        <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
        Zurück zur Übersicht
      </Link>

      <div className="flex flex-col gap-1">
        <h1 className="text-[34px] font-bold text-h1">Wichteln</h1>
        <p className="max-w-xl text-sm text-muted">
          Lege eine Gruppe an, trage Teilnehmer:innen ein und lose
          automatisch aus, wer wen beschenkt.
        </p>
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <section
          aria-labelledby="neue-gruppe"
          className="surface reveal flex min-w-0 flex-1 basis-[320px] flex-col gap-4 rounded-2xl p-6 max-lg:max-w-full lg:max-w-[380px]"
        >
          <h2 id="neue-gruppe" className="text-xl font-bold text-heading">
            Neue Gruppe anlegen
          </h2>
          <WichtelGroupForm />
        </section>

        <section
          aria-labelledby="deine-gruppen"
          className="surface reveal flex min-w-0 flex-[999] basis-[560px] flex-col gap-2 rounded-2xl p-6"
        >
          <h2 id="deine-gruppen" className="text-xl font-bold text-heading">
            Deine Gruppen {groups.length > 0 ? `(${groups.length})` : ""}
          </h2>
          {groups.length === 0 ? (
            <div className="surface-dashed mt-2 flex flex-col gap-1 rounded-xl p-5">
              <p className="font-semibold text-heading">Noch keine Gruppe angelegt</p>
              <p className="text-sm text-muted">
                Lege unter „Neue Gruppe anlegen“ eine Gruppe an. Danach kannst du Teilnehmer:innen
                über einen Einladungslink einladen.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {groups.map((group) => (
                <li key={group.id}>
                  <Link
                    href={`/dashboard/wichteln/${group.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg py-3 text-sm transition duration-150 hover:bg-hover"
                  >
                    <span className="flex flex-col">
                      <span className="font-semibold text-heading">{group.name}</span>
                      <span className="text-xs text-muted">
                        {group.drawnAt ? "Ausgelost" : "Noch nicht ausgelost"}
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
