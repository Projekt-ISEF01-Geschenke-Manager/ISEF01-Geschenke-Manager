import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";

export default function NotFound() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-4 px-6 py-14 text-center">
        <p className="text-sm font-semibold text-muted">404</p>
        <h1 className="text-3xl font-bold text-heading">Seite nicht gefunden</h1>
        <p className="text-sm text-muted">
          Diese Seite existiert nicht oder ist nicht mehr verfügbar.
        </p>
        <Link href="/" className="btn btn-primary">
          Zur Startseite
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
