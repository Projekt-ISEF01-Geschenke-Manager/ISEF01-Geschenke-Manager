"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy } from "lucide-react";

// window.location.origin aendert sich zur Laufzeit nicht - kein Abo noetig.
function subscribeNoop() {
  return () => {};
}

// Absoluter, kopierbarer Link (z. B. Einladungs- oder persoenlicher
// Wichtel-Link). Gleiches Muster wie share-link-form.tsx/shared-link-item.tsx:
// `${window.location.origin}${path}` + navigator.clipboard.writeText + Button
// mit Haken bei Erfolg. Der Origin ist erst im Browser bekannt - beim
// Server-Rendern steht deshalb zunaechst nur der Pfad da (kein
// Hydration-Mismatch dank getServerSnapshot).
export function CopyableLink({
  path,
  label = "Link kopieren",
}: {
  path: string;
  label?: string;
}) {
  const origin = useSyncExternalStore(
    subscribeNoop,
    () => window.location.origin,
    () => "",
  );
  const [copied, setCopied] = useState(false);

  function copyLink() {
    const url = `${window.location.origin}${path}`;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopied(true);
      })
      .catch(() => {
        setCopied(false);
      });
  }

  return (
    <div className="flex flex-col gap-2">
      <code className="block rounded-lg bg-subtle px-3 py-2 text-sm break-all">
        {`${origin}${path}`}
      </code>
      <button
        type="button"
        onClick={copyLink}
        className={`btn btn-sm self-start ${copied ? "btn-success" : "btn-secondary"}`}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <Copy className="h-3.5 w-3.5 shrink-0" />
        )}
        {copied ? "Kopiert" : label}
      </button>
    </div>
  );
}
