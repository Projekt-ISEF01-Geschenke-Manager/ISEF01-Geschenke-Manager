import { Skeleton, SkeletonRegion } from "@/components/skeleton";

// Skeleton der Einstellungsseite - gleicher Aufbau und gleiche Breite wie
// die echte Seite: Zurueck-Button, Titel mit Untertitel, darunter zwei
// schmale Karten (Erinnerungen mit zwei Haekchen und Speichern-Button,
// Darstellung mit einem Haekchen). Ohne diese Datei griff das Skeleton der
// Uebersicht. Die Admin-Karte (nur fuer Admins) fehlt bewusst.
export default function EinstellungenLoading() {
  return (
    <main className="mx-auto flex w-full max-w-[1140px] flex-1 flex-col gap-7 px-6 pt-8 pb-14 2xl:max-w-[1600px]">
      <SkeletonRegion className="flex flex-col gap-7">
        <Skeleton className="skeleton-round h-7 w-44" />

        <div className="flex flex-col gap-2">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>

        <div className="surface flex min-w-0 max-w-[480px] flex-col gap-4 rounded-2xl p-6">
          <Skeleton className="h-6 w-36" />
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-4 shrink-0" />
              <Skeleton className="h-4 w-64 max-w-full" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-4 shrink-0" />
              <Skeleton className="h-4 w-56 max-w-full" />
            </div>
            <Skeleton className="skeleton-round h-11 w-32" />
          </div>
        </div>

        <div className="surface flex min-w-0 max-w-[480px] flex-col gap-4 rounded-2xl p-6">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-4 w-72 max-w-full" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-4 shrink-0" />
            <Skeleton className="h-4 w-48 max-w-full" />
          </div>
        </div>
      </SkeletonRegion>
    </main>
  );
}
