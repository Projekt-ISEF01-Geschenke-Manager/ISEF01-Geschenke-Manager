import { Skeleton, SkeletonRegion } from "@/components/skeleton";

// Skeleton der Seite "Wichteln" - gleicher Aufbau und gleiche Breite wie
// die echte Seite: Zurueck-Button, Titel, links die Karte "Neue Gruppe
// anlegen" (Formular), rechts die Liste der eigenen Gruppen. Gleiches
// Muster wie /dashboard/teilen/loading.tsx.
export default function WichtelnLoading() {
  return (
    <main className="mx-auto flex w-full max-w-[1140px] flex-1 flex-col gap-7 px-6 pt-8 pb-14 2xl:max-w-[1600px]">
      <SkeletonRegion className="flex flex-col gap-7">
        <Skeleton className="skeleton-round h-7 w-44" />

        <div className="flex flex-col gap-2">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>

        <div className="flex flex-wrap items-start gap-6">
          <div className="surface flex min-w-0 flex-1 basis-[320px] flex-col gap-4 rounded-2xl p-6 max-lg:max-w-full lg:max-w-[380px]">
            <Skeleton className="h-6 w-48" />
            {[0, 1, 2].map((field) => (
              <div key={field} className="flex flex-col gap-1.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-9 w-full" />
              </div>
            ))}
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-24 w-full" />
            </div>
            <Skeleton className="skeleton-round h-9 w-36" />
          </div>

          <div className="surface flex min-w-0 flex-[999] basis-[560px] flex-col gap-2 rounded-2xl p-6">
            <Skeleton className="h-6 w-40" />
            <div className="divide-y divide-line">
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex flex-col gap-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-28" />
                  </div>
                  <Skeleton className="h-5 w-5 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </SkeletonRegion>
    </main>
  );
}
