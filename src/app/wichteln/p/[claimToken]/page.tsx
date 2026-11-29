import { notFound } from "next/navigation";
import { refresh } from "next/cache";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { WichtelWishForm } from "@/components/wichtel-wish-form";
import { WichtelWishList } from "@/components/wichtel-wish-list";
import {
  getParticipantByClaimToken,
  upsertWish,
  deleteWish,
  type WishFormState,
} from "@/app/actions/wichteln-public";

// Oeffentliche, unauthentifizierte persoenliche Seite einer bereits
// bestaetigten Person (claimParticipant setzt den Claim-Token-Cookie und
// verlinkt hierher, siehe /wichteln/g/[inviteToken]). Soll wie
// /wichteln/g/[inviteToken] und /teilen/[token] nicht in Suchmaschinen
// landen (kein Login noetig, der Link ist das einzige "Geheimnis").
export const metadata = {
  robots: { index: false, follow: false },
};

// Laedt pro Request aus der DB - kann keine instant Navigation liefern
// (cacheComponents ist an, next.config.ts), gleiches Muster wie bei
// /wichteln/g/[inviteToken] und /teilen/[token].
export const instant = false;

export default async function WichtelPersonalPage({
  params,
}: {
  params: Promise<{ claimToken: string }>;
}) {
  const { claimToken } = await params;

  const participant = await getParticipantByClaimToken(claimToken);

  // Ungueltiger/nicht (mehr) existierender Claim-Token - neutrale 404
  // statt Fehlermeldung, verraet nichts ueber den Grund (wie bei
  // /wichteln/g/[inviteToken] und /teilen/[token]).
  if (!participant) {
    notFound();
  }

  // Weder upsertWish noch deleteWish (Task 5) rufen selbst revalidatePath/
  // refresh() auf - das ist bewusst Aufgabe dieser Seite (siehe Task-5-
  // Bericht: "Task 7 ... owns whatever revalidation/refresh strategy it
  // needs"). refresh() ist in dieser Next-Version (cacheComponents, siehe
  // AGENTS.md) nur innerhalb einer Server Action aufrufbar, deshalb zwei
  // duenne, hier definierte Wrapper-Actions statt die Task-5-Funktionen
  // direkt an die Formulare/Buttons zu binden - ohne refresh() wuerde die
  // aktuelle Route nach einer erfolgreichen Aenderung nicht neu gerendert,
  // die Liste bliebe also auf dem Stand vor dem Absenden stehen.
  async function addWish(
    prevState: WishFormState,
    formData: FormData,
  ): Promise<WishFormState> {
    "use server";
    const result = await upsertWish(claimToken, prevState, formData);
    if (result?.success) {
      refresh();
    }
    return result;
  }

  async function removeWish(wishId: string) {
    "use server";
    await deleteWish(claimToken, wishId);
    // Auch im Fehlerfall neu rendern: ein deleteWish-Fehler (z. B. fremder
    // Wunsch, siehe wichteln-public.ts) soll nicht stillschweigend so
    // aussehen, als waere der Eintrag weg - die Liste bleibt dann aber
    // unveraendert, da deleteWish nichts geloescht hat.
    refresh();
  }

  return (
    <>
      <SiteHeader badge="Wichteln · Deine Seite" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 pt-8 pb-14">
        <div className="flex flex-col gap-2">
          <h1 className="text-[34px] leading-tight font-bold text-h1">
            Hallo {participant.name}
          </h1>
          {participant.phase === "waiting" ? (
            <p className="text-sm text-muted">
              Warte auf Auslosung - trag hier schon mal ein, worüber du dich
              freuen würdest.
            </p>
          ) : (
            <p className="text-sm text-muted">
              Du beschenkst: <strong>{participant.receiverName}</strong>
            </p>
          )}
        </div>

        {participant.phase === "assigned" && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold text-heading">
              Wunschliste von {participant.receiverName}
            </h2>
            <WichtelWishList wishes={participant.receiverWishes} editable={false} />
          </section>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-heading">
            Deine eigene Wunschliste
          </h2>
          <p className="text-sm text-muted">
            Die darf jederzeit weiter wachsen - auch nach der Auslosung noch.
          </p>
          <WichtelWishForm action={addWish} />
          <WichtelWishList
            wishes={
              participant.phase === "waiting"
                ? participant.wishes
                : participant.myWishes
            }
            editable
            onDelete={removeWish}
          />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
