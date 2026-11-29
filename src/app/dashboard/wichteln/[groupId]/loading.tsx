import { Skeleton, SkeletonRegion } from "@/components/skeleton";

// Skeleton der Detailseite einer Wichtel-Gruppe - eigene Datei, damit hier
// nicht das Skeleton der Gruppenliste (../loading.tsx) greift. Gleicher
// Aufbau und gleiche Breite wie die echte Seite: Zurueck-Button, Titel,
// Einladungslink-Karte, Teilnehmer:innen-Karte mit Zeilen, Ausschluesse,
// Auslosen.
export default function WichtelGroupLoading() {
  return (
    <main className="mx-auto flex w-full max-w-[900px] flex-1 flex-col gap-7 px-6 pt-8 pb-14 2xl:max-w-[1100px]">
      <SkeletonRegion className="flex flex-col gap-7">
        <Skeleton className="skeleton-round h-7 w-52" />

        <div className="flex flex-col gap-2">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-4 w-40" />
        </div>

        <div className="surface flex flex-col gap-3 rounded-2xl p-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="skeleton-round h-7 w-32" />
        </div>

        <div className="flex flex-col gap-6">
          <div className="surface flex flex-col gap-4 rounded-2xl p-6">
            <Skeleton className="h-6 w-48" />
            <div className="flex flex-col gap-3">
              {[0, 1, 2].map((row) => (
                <div
                  key={row}
                  className="surface flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-col gap-2">
                    <Skeleton className="h-4 w-32" />
                    <div className="flex gap-3">
                      <Skeleton className="skeleton-round h-5 w-20" />
                      <Skeleton className="h-4 w-16" />
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <Skeleton className="skeleton-round h-7 w-36" />
                    <Skeleton className="skeleton-round h-7 w-24" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="surface flex flex-col gap-4 rounded-2xl p-6">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-4 w-96 max-w-full" />
          </div>

          <div className="surface flex flex-col gap-4 rounded-2xl p-6">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-4 w-80 max-w-full" />
            <Skeleton className="skeleton-round h-9 w-36" />
          </div>
        </div>
      </SkeletonRegion>
    </main>
  );
}
