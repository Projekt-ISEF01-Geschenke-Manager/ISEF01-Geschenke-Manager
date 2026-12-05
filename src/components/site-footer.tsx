import Link from "next/link";

// Gleiche Fußzeile auf allen Seiten, ohne Login erreichbar
// (Wireframe-Annotation "Footer").
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-subtle text-sm text-muted">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 pt-2 pb-1 sm:flex-row">
        <span>© 2026 Geschenke-Manager · IU-Projekt ISEF01</span>
        <span className="flex gap-4">
          <Link href="/impressum" className="underline">
            Impressum
          </Link>
          <Link href="/datenschutz" className="underline">
            Datenschutz
          </Link>
        </span>
      </div>
      <p className="mx-auto max-w-5xl px-4 pb-2 text-center text-xs sm:text-left">
        Hinweis: Diese Website ist ein Studienprojekt. Alle angezeigten Daten sind fiktiv und
        dienen ausschließlich Demonstrationszwecken.
      </p>
    </footer>
  );
}
