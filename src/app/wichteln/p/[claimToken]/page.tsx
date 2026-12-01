import { notFound } from "next/navigation";
import { Bookmark } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { WichtelWishForm } from "@/components/wichtel-wish-form";
import { WichtelWishList } from "@/components/wichtel-wish-list";
import { CopyableLink } from "@/components/copyable-link";
import {
  getParticipantByClaimToken,
  upsertWish,
  deleteWish,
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

  // upsertWish/deleteWish (Task 5) validieren bei Erfolg selbst
  // "/wichteln/p/{claimToken}" neu (revalidatePath, siehe
  // wichteln-public.ts) - gleiches Muster wie
  // toggleGiftStatusViaSharedLink in shared-gifts.ts. Hier deshalb nur mit
  // dem claimToken aus der URL binden, wie WichtelParticipantClaimList
  // (Task 6) es mit claimParticipant/inviteToken tut - keine eigene
  // Revalidierungs-Logik auf dieser Seite noetig.
  // saveWish uebernimmt sowohl Neuanlegen als auch Bearbeiten (upsertWish
  // unterscheidet anhand des "wishId"-Felds in formData, siehe
  // wichteln-public.ts) - deshalb dieser Name statt "addWish".
  const saveWish = upsertWish.bind(null, claimToken);
  const removeWish = deleteWish.bind(null, claimToken);

  return (
    <>
      <SiteHeader badge="Wichteln · Deine Seite" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 pt-8 pb-14">
        <div className="flex flex-col gap-2">
          <h1 className="text-[34px] leading-tight font-bold text-h1">
            Hallo {participant.name}
          </h1>
          {participant.phase === "waiting" && (
            <p className="text-sm text-muted">
              Warte auf Auslosung - trag hier schon mal ein, worüber du dich
              freuen würdest.
            </p>
          )}
          {/* Subtiler, immer sichtbarer Hinweis (ohne Scrollen) auf den
              persönlichen Link weiter unten - der ist sonst leicht zu
              übersehen, aber nach dem Losen der einzige Weg zurück. */}
          <a
            href="#dein-link"
            className="flex w-fit items-center gap-1.5 text-xs text-muted"
          >
            <Bookmark className="h-3.5 w-3.5 shrink-0" />
            Vergiss nicht, deinen persönlichen Link zu speichern (weiter unten)
          </a>
        </div>

        {participant.phase === "assigned" && (
          <div className="surface reveal flex flex-col gap-1 rounded-2xl p-5">
            <p className="text-sm text-muted">Du beschenkst</p>
            <p className="text-2xl leading-tight font-bold text-accent">
              {participant.receiverName}
            </p>
          </div>
        )}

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
          <WichtelWishForm action={saveWish} />
          <WichtelWishList
            wishes={
              participant.phase === "waiting"
                ? participant.wishes
                : participant.myWishes
            }
            editable
            onSave={saveWish}
            onDelete={removeWish}
          />
        </section>

        {/* Der eigene Link ist nach dem Losen der einzige Weg zurueck
            (die Organisator:in kann den Zugang dann bewusst nicht mehr
            zuruecksetzen, siehe resetParticipantAccess) - deshalb hier
            jederzeit wieder abrufbar, z. B. fuer ein zweites Geraet. */}
        <section
          aria-labelledby="dein-link"
          className="surface reveal flex flex-col gap-3 rounded-2xl p-6"
        >
          <h2 id="dein-link" className="text-lg font-semibold text-heading">
            Dein persönlicher Link
          </h2>
          <p className="text-sm text-muted">
            Speichere diesen Link (z. B. als Lesezeichen), um auch auf einem
            anderen Gerät hierher zurückzukommen. Gib ihn nicht weiter - wer
            ihn hat, sieht, wen du beschenkst.
          </p>
          <CopyableLink path={`/wichteln/p/${claimToken}`} />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
