import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { WichtelParticipantClaimList } from "@/components/wichtel-participant-claim-list";
import {
  getGroupForJoin,
  claimParticipant,
  joinGroupWithNewName,
} from "@/app/actions/wichteln-public";

// Oeffentliche, unauthentifizierte Seite hinter dem Einladungslink einer
// Wichtel-Gruppe - soll wie /teilen/[token] nicht in Suchmaschinen landen
// (kein Login noetig, Link ist das einzige "Geheimnis").
export const metadata = {
  robots: { index: false, follow: false },
};

// Laedt pro Request aus der DB und liest Cookies - kann (wie jede andere
// dynamische Seite im Projekt, siehe z. B. /teilen/[token]) keine instant
// Navigation liefern (cacheComponents ist an, next.config.ts).
export const instant = false;

export default async function WichtelJoinPage({
  params,
}: {
  params: Promise<{ inviteToken: string }>;
}) {
  const { inviteToken } = await params;

  const group = await getGroupForJoin(inviteToken);

  // Ungueltiger/nicht (mehr) existierender Einladungslink - neutrale 404
  // statt Fehlermeldung, verraet nichts ueber den Grund (wie bei
  // /teilen/[token]).
  if (!group) {
    notFound();
  }

  // War diese Person schon einmal hier und hat bereits einen Namen
  // bestaetigt (Cookie aus claimParticipant), bringt ein erneuter Besuch
  // des Einladungslinks sie direkt zurueck zu ihrer persoenlichen Seite,
  // statt ihr wieder die ganze Namensliste zu zeigen - reine Bequemlichkeit,
  // kein Sicherheitsmechanismus. getGroupForJoin liefert ownClaimToken nur,
  // wenn der Cookie-Token noch zu einer bestaetigten Person GENAU DIESER
  // Gruppe gehoert; ein veralteter Cookie (nach Zuruecksetzen/Entfernen)
  // wird ignoriert und die normale Namensliste gezeigt, statt in eine 404
  // ohne Rueckweg weiterzuleiten.
  if (group.ownClaimToken) {
    redirect(`/wichteln/p/${group.ownClaimToken}`);
  }

  const onClaim = claimParticipant.bind(null, inviteToken);
  const onJoinWithNewName = joinGroupWithNewName.bind(null, inviteToken);

  return (
    <>
      <SiteHeader badge="Wichteln · Gruppe beitreten" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 pt-8 pb-14">
        <div className="flex flex-col gap-2">
          <h1 className="text-[34px] leading-tight font-bold text-h1">
            {group.groupName}
          </h1>
          {!group.drawn && (
            <p className="text-sm text-muted">
              Welcher Name in dieser Liste bist du? Steht er noch nicht
              drin, trag ihn weiter unten selbst ein. Nach deiner
              Bestätigung bekommst du einen persönlichen Link für deine
              Wunschliste.
            </p>
          )}
        </div>

        <WichtelParticipantClaimList
          participants={group.participants}
          drawn={group.drawn}
          onClaim={onClaim}
          onJoinWithNewName={onJoinWithNewName}
        />
      </main>
      <SiteFooter />
    </>
  );
}
