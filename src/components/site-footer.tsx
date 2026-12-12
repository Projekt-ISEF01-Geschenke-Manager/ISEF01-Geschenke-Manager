import Link from "next/link";

// Gleiche Fußzeile auf allen Seiten, ohne Login erreichbar
// (Wireframe-Annotation "Footer"). Die Links stehen auf Breite rechts und
// mittig zwischen den beiden Textzeilen; auf dem Handy untereinander.
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-subtle text-sm text-muted print:hidden">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-4 py-4 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className="flex flex-col gap-1">
          <span>© 2026 Giftwise · IU-Projekt ISEF01</span>
          <p className="text-xs">
            Giftwise ist als Studienprojekt an der IU Internationalen Hochschule entstanden.
          </p>
        </div>
        <nav aria-label="Rechtliches" className="flex gap-4">
          <Link href="/impressum" className="underline">
            Impressum
          </Link>
          <Link href="/datenschutz" className="underline">
            Datenschutz
          </Link>
        </nav>
      </div>
    </footer>
  );
}
