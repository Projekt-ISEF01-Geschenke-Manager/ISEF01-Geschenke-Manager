"use client";

import { Printer } from "lucide-react";

// A11: oeffnet den Druckdialog des Browsers (dort auch "Als PDF speichern").
// Braucht "use client", weil window.print() nur im Browser existiert.
// print:hidden - der Button selbst soll nicht mit auf dem Papier landen.
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => {
        window.print();
      }}
      className="btn btn-primary print:hidden"
    >
      <Printer className="h-4 w-4 shrink-0" />
      Drucken
    </button>
  );
}
