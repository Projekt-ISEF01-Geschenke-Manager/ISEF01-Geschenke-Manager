"use client";

import { useRef, useState } from "react";
import { PersonForm } from "./person-form";
import { GiftForm } from "./gift-form";
import { PersonSearchList, type PersonCard } from "./person-search-list";
import { OccasionListCard } from "./occasion-list-card";
import { OccasionForm, type EditableOccasion } from "./occasion-form";
import { Modal } from "./modal";
import { Toast } from "./toast";
import { monthAbbreviation } from "@/lib/format";

type Option = { id: string; name: string };

export type UpcomingEntry = {
  key: string;
  day: number;
  month: number;
  daysUntil: number;
  title: string;
  subtitle: string;
  chip: string;
};

type WeihnachtenStatus = {
  year: number;
  peopleCount: number;
  purchasedCount: number;
  nextReminderText: string | null;
};

// Besitzt den Zustand der beiden Popups (Person/Idee anlegen) - ein
// gemeinsamer Client-Wrapper, weil sowohl die Buttons oben auf der Seite
// als auch die gestrichelte Kachel unten in PersonSearchList dasselbe
// "Person anlegen"-Popup oeffnen sollen. Struktur/Maße 1:1 aus der
// Referenz-Mockup-Datei (Uebersicht.dc.html).
export function DashboardOverview({
  people,
  personCards,
  occasions,
  customOccasions,
  upcoming,
  weihnachten,
}: {
  people: Option[];
  personCards: PersonCard[];
  occasions: Option[];
  customOccasions: EditableOccasion[];
  upcoming: UpcomingEntry[];
  weihnachten: WeihnachtenStatus | null;
}) {
  const personDialogRef = useRef<HTMLDialogElement>(null);
  const giftDialogRef = useRef<HTMLDialogElement>(null);
  const occasionDialogRef = useRef<HTMLDialogElement>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const openPersonModal = () => {
    personDialogRef.current?.showModal();
  };
  const openGiftModal = () => {
    giftDialogRef.current?.showModal();
  };
  const openOccasionModal = () => {
    occasionDialogRef.current?.showModal();
  };

  function handlePersonSaved() {
    personDialogRef.current?.close();
    setToastMessage("Person wurde hinzugefügt");
  }

  function handleGiftSaved() {
    giftDialogRef.current?.close();
    setToastMessage("Idee wurde erfasst");
  }

  function handleOccasionSaved() {
    occasionDialogRef.current?.close();
    setToastMessage("Anlass wurde hinzugefügt");
  }

  const showAnlaesseCard = upcoming.length > 0 || (weihnachten && weihnachten.peopleCount > 0);
  const weihnachtenPct =
    weihnachten && weihnachten.peopleCount > 0
      ? Math.round((weihnachten.purchasedCount / weihnachten.peopleCount) * 100)
      : 0;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[34px] font-bold text-h1">Deine Übersicht</h1>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={openPersonModal}
            className="btn btn-outline"
          >
            + Person anlegen
          </button>
          {people.length > 0 && (
            <button
              type="button"
              onClick={openGiftModal}
              className="btn btn-primary"
            >
              + Idee erfassen
            </button>
          )}
          <button
            type="button"
            onClick={openOccasionModal}
            className="btn btn-outline"
          >
            + Anlass anlegen
          </button>
        </div>
      </div>

      {/* Zwei Spalten, die auf schmalen Bildschirmen untereinander
          umbrechen: Anlässe-Spalte flex:1 1 320px/max-width 380px,
          Personenbereich flex:999 1 560px. */}
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-1 basis-[320px] flex-col gap-6 max-lg:max-w-full lg:max-w-[380px]">
        {showAnlaesseCard && (
          <section
            aria-labelledby="anlaesse"
            className="flex flex-col gap-4 surface reveal rounded-2xl p-6"
          >
            <h2 id="anlaesse" className="text-xl font-bold text-heading">
              Nächste Anlässe
            </h2>

            {upcoming.length > 0 && (
              <div className="flex flex-col">
                {upcoming.map((entry) => (
                  <div
                    key={entry.key}
                    className="flex items-center gap-3 border-b border-rule py-3"
                  >
                    <span className="flex h-[52px] w-[52px] shrink-0 flex-col items-center justify-center rounded-[10px] border border-tag-border bg-subtle text-xs text-text">
                      <span className="text-sm font-bold">{entry.day}.</span>
                      <span>{monthAbbreviation(entry.month)}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-text">
                        {entry.title}
                      </span>
                      <span className="block text-[13px] text-muted">{entry.subtitle}</span>
                    </span>
                    <span className="shrink-0 rounded-full border border-tag-border px-2.5 py-[3px] text-xs text-tag-text">
                      {entry.chip}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {weihnachten && weihnachten.peopleCount > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="text-[15px] font-semibold text-heading">
                  Weihnachten {weihnachten.year}
                </h3>
                <p className="text-sm text-text">
                  {weihnachten.purchasedCount} von {weihnachten.peopleCount}{" "}
                  {weihnachten.peopleCount === 1 ? "Person" : "Personen"} besorgt
                </p>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={weihnachten.peopleCount}
                  aria-valuenow={weihnachten.purchasedCount}
                  aria-label="Personen besorgt"
                  className="h-2 overflow-hidden rounded-full bg-track"
                >
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
                    style={{ width: `${weihnachtenPct}%` }}
                  />
                </div>
                <a
                  href="#personen"
                  className="text-sm link-hover text-accent underline transition"
                >
                  Status je Person ansehen
                </a>
                {weihnachten.nextReminderText && (
                  <p className="text-sm text-muted">{weihnachten.nextReminderText}</p>
                )}
              </div>
            )}
          </section>
        )}

        <OccasionListCard occasions={customOccasions} />
        </div>

        <PersonSearchList people={personCards} onAddPerson={openPersonModal} />
      </div>

      <Modal dialogRef={personDialogRef} title="Person anlegen">
        <PersonForm onSuccess={handlePersonSaved} />
      </Modal>
      <Modal dialogRef={giftDialogRef} title="Idee erfassen">
        <GiftForm people={people} occasions={occasions} onSuccess={handleGiftSaved} />
      </Modal>
      <Modal dialogRef={occasionDialogRef} title="Anlass anlegen">
        <OccasionForm onSuccess={handleOccasionSaved} />
      </Modal>

      <Toast
        message={toastMessage}
        onDismiss={() => {
          setToastMessage(null);
        }}
      />
    </>
  );
}
