import { Skeleton, SkeletonRegion } from "@/components/skeleton";

// Skeleton der Gesamtliste - gleicher Aufbau und gleiche Breite wie die
// echte Seite: Titel mit Stand, zwei Buttons, darunter Personen-Karten.
export default function FullListLoading() {
  return (
    <main className="mx-auto flex w-full max-w-[1140px] flex-1 flex-col gap-7 px-6 pt-8 pb-14">
      <SkeletonRegion className="flex flex-col gap-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-9 w-52" />
            <Skeleton className="h-4 w-48" />
          </div>
          <div className="flex gap-3">
            <Skeleton className="skeleton-round h-11 w-56" />
            <Skeleton className="skeleton-round h-11 w-28" />
          </div>
        </div>

        {[0, 1, 2].map((card) => (
          <div key={card} className="surface flex flex-col gap-2 rounded-2xl p-6">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-56" />
            <Skeleton className="mt-3 h-4 w-24" />
            <Skeleton className="h-4 w-full max-w-md" />
            <Skeleton className="h-4 w-full max-w-sm" />
            <Skeleton className="mt-3 h-4 w-36" />
            <Skeleton className="h-4 w-full max-w-xs" />
          </div>
        ))}
      </SkeletonRegion>
    </main>
  );
}
