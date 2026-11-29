import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import {
  getGroupProgress,
  addParticipant,
  removeParticipant,
  addExclusion,
  removeExclusion,
  drawGroup,
  resetParticipantAccess,
  deleteGroup,
} from "@/app/actions/wichteln-admin";
import { WichtelAdminPanel } from "@/components/wichtel-admin-panel";
import { CopyableLink } from "@/components/copyable-link";

export const instant = false;

// Admin-Detailseite einer einzelnen Wichtel-Gruppe (Task 11). requireUser()
// hier zusaetzlich zum internen Aufruf in getGroupProgress() - gleiches
// Muster wie /dashboard/wichteln (Uebersicht) und /dashboard/personen/[id]:
// ein nicht eingeloggter Aufruf soll zur Login-Seite leiten, nicht erst
// irgendwo in der Server Action scheitern.
export default async function WichtelGroupPage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = await params;
  await requireUser();

  const group = await getGroupProgress(groupId);

  // getGroupProgress() gibt fuer eine fremde und fuer eine nicht
  // existierende groupId identisch null zurueck (RLS-Select ohne Treffer) -
  // 404 in beiden Faellen, kein Unterschied nach aussen (gleiches Prinzip
  // wie /dashboard/personen/[id]).
  if (!group) {
    notFound();
  }

  return (
    <main className="mx-auto flex w-full max-w-[900px] flex-1 flex-col gap-7 px-6 pt-8 pb-14 2xl:max-w-[1100px]">
      <Link href="/dashboard/wichteln" className="btn btn-secondary btn-sm w-fit">
        <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
        Zurück zu deinen Gruppen
      </Link>

      <div className="flex flex-col gap-1">
        <h1 className="text-[34px] font-bold text-h1">{group.name}</h1>
        {(group.budget || group.eventDate) && (
          <p className="text-sm text-muted">
            {[group.budget, group.eventDate].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>

      <section
        aria-labelledby="einladungslink-heading"
        className="surface reveal flex flex-col gap-3 rounded-2xl p-6"
      >
        <h2 id="einladungslink-heading" className="text-xl font-bold text-heading">
          Einladungslink
        </h2>
        <p className="text-sm text-muted">
          Ein Link für die ganze Gruppe - jede Person wählt darüber ihren
          eigenen Namen aus.
        </p>
        <CopyableLink path={`/wichteln/g/${group.inviteToken}`} />
      </section>

      <WichtelAdminPanel
        group={group}
        onAddParticipant={addParticipant.bind(null, group.id)}
        onRemoveParticipant={removeParticipant.bind(null, group.id)}
        onAddExclusion={addExclusion.bind(null, group.id)}
        onRemoveExclusion={removeExclusion.bind(null, group.id)}
        onDraw={drawGroup.bind(null, group.id)}
        onResetAccess={resetParticipantAccess.bind(null, group.id)}
        onDeleteGroup={deleteGroup.bind(null, group.id)}
      />
    </main>
  );
}
