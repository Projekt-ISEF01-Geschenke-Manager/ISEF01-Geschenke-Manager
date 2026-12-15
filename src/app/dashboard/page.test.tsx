// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";

const peopleOrderMock = vi.fn();
const occasionsOrderMock = vi.fn();
const giftsSelectMock = vi.fn();
// Standardmäßig bestätigt, damit bestehende Tests nicht unerwartet das
// E-Mail-Bestätigungs-Banner mitrendern - eigener Test weiter unten prüft
// explizit den unbestätigten Fall. Der Vorname/"Angemeldet als"-Teil lebt
// jetzt im Dashboard-Layout (siehe layout.test.tsx), nicht mehr hier.
let emailConfirmedAt: string | null = "2026-10-01T00:00:00.000Z";
// Standardmäßig ungesetzt (nie gespeichert), damit der Default-Fall
// "remind_christmas war noch nie explizit false" mitgetestet wird - nur
// ein ausdrückliches false in einem Test schaltet die Zeile ab.
let userMetadata: Record<string, unknown> | undefined;
// Standardmäßig kein Test-Account - eigener Test prueft explizit den
// is_test_account-Fall (die Weihnachts-Statusmail wird an solche Konten
// nie verschickt, siehe send-christmas-status.ts).
let appMetadata: Record<string, unknown> | undefined;

vi.mock("@/lib/supabase/server", () => ({
  requireUser: async () => ({
    supabase: {
      from: (table: string) => {
        if (table === "people") {
          return { select: () => ({ order: peopleOrderMock }) };
        }
        if (table === "occasions") {
          return { select: () => ({ order: occasionsOrderMock }) };
        }
        if (table === "gifts") {
          return { select: (...args: unknown[]) => giftsSelectMock(...args) };
        }
        throw new Error(`Unerwartete Tabelle in Test: ${table}`);
      },
    },
    user: {
      email_confirmed_at: emailConfirmedAt,
      user_metadata: userMetadata,
      app_metadata: appMetadata,
    },
  }),
}));

vi.mock("@/app/actions/auth", () => ({
  signout: async () => {},
  resendConfirmation: async () => {},
}));

// connection() braucht echten Next.js-Request-Kontext (nicht im Unit-Test
// vorhanden) - hier nur fuer den DashboardOverview-Remount-Key gebraucht
// (Issue #167), fuer die Tests selbst ohne Bedeutung.
vi.mock("next/server", () => ({
  connection: async () => {},
}));

const { default: DashboardPage } = await import("./page");

// jsdom implementiert <dialog> nur als normales Element, showModal()/close()
// existieren dort nicht einmal als No-op-Stubs - gleiches Muster wie
// dashboard-overview.test.tsx, hier gebraucht fuer den Test, der das
// Idee-Popup oeffnet.
let showModalMock: ReturnType<typeof vi.fn<() => void>>;
let closeMock: ReturnType<typeof vi.fn<(returnValue?: string) => void>>;

// Fixer "heute"-Zeitpunkt, damit die Tage-bis-Berechnungen deterministisch
// sind (siehe src/lib/upcoming.ts).
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 9, 26)); // 26.10.2026
  peopleOrderMock.mockReset();
  occasionsOrderMock.mockReset();
  giftsSelectMock.mockReset();
  emailConfirmedAt = "2026-10-01T00:00:00.000Z";
  userMetadata = undefined;
  appMetadata = undefined;
  showModalMock = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  closeMock = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });
  HTMLDialogElement.prototype.showModal = showModalMock;
  HTMLDialogElement.prototype.close = closeMock;
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  // @ts-expect-error - jsdom kennt showModal()/close() nativ nicht, Stubs entfernen
  delete HTMLDialogElement.prototype.showModal;
  // @ts-expect-error - siehe oben
  delete HTMLDialogElement.prototype.close;
});

describe("DashboardPage", () => {
  it(
    "zeigt Geburtstage der naechsten 60 Tage und Weihnachten, sortiert " +
      "nach Tagen bis dahin",
    async () => {
      peopleOrderMock.mockResolvedValue({
        data: [
          {
            id: "person-1",
            name: "Oma Erna",
            birthday_day: 14,
            birthday_month: 11, // in 19 Tagen ab 26.10.2026
            birthday_year: 1960,
            interests: [],
          },
          {
            id: "person-2",
            name: "Opa Karl",
            birthday_day: 1,
            birthday_month: 1, // weit ausserhalb des 60-Tage-Fensters
            birthday_year: null,
            interests: [],
          },
        ],
      });
      occasionsOrderMock.mockResolvedValue({
        data: [{ id: "occasion-weihnachten", name: "Weihnachten" }],
      });
      giftsSelectMock.mockResolvedValue({
        data: [
          {
            person_id: "person-1",
            status: "idea",
            occasion_id: "occasion-weihnachten",
          },
        ],
      });

      const element = await DashboardPage();
      render(element);

      const heading = screen.getByText("Nächste Anlässe");
      const entriesWrapper = heading.nextElementSibling;
      const labels = Array.from(entriesWrapper?.children ?? []).map(
        (row) => row.textContent,
      );

      // Geburtstag (in 19 Tagen) kommt vor Weihnachten (in 59 Tagen);
      // Opa Karls Geburtstag (1. Januar, weit draussen) taucht nicht auf.
      expect(labels).toHaveLength(2);
      expect(labels[0]).toContain("Geburtstag");
      expect(labels[0]).toContain("in 19 Tagen");
      expect(labels[1]).toContain("Weihnachten");
      expect(labels[1]).toContain("in 59 Tagen");
      expect(labels.join(" ")).not.toContain("Opa Karl");
    },
  );

  it.each([
    [2027, 28],
    [2028, 29],
  ])("zeigt einen 29.02.-Geburtstag im Jahr %i am %i. Februar", async (year, day) => {
    vi.setSystemTime(new Date(year, 1, 27));
    peopleOrderMock.mockResolvedValue({
      data: [{
        id: "person-leap",
        name: "Anna",
        birthday_day: 29,
        birthday_month: 2,
        birthday_year: null,
        interests: [],
      }],
    });
    occasionsOrderMock.mockResolvedValue({ data: [] });
    giftsSelectMock.mockResolvedValue({ data: [] });

    render(await DashboardPage());

    const entries = screen.getByText("Nächste Anlässe").nextElementSibling;
    expect(entries?.textContent).toContain(`${day}.Feb`);
    expect(entries?.textContent).toContain(day === 28 ? "Geburtstag · morgen" : "Geburtstag · in 2 Tagen");
  });

  it("zeigt den Weihnachtsstatus nur, wenn es Weihnachts-Ideen gibt", async () => {
    peopleOrderMock.mockResolvedValue({
      data: [
        {
          id: "person-1",
          name: "Oma Erna",
          birthday_day: null,
          birthday_month: null,
          birthday_year: null,
          interests: [],
        },
        {
          id: "person-2",
          name: "Papa",
          birthday_day: null,
          birthday_month: null,
          birthday_year: null,
          interests: [],
        },
      ],
    });
    occasionsOrderMock.mockResolvedValue({
      data: [{ id: "occasion-weihnachten", name: "Weihnachten" }],
    });
    giftsSelectMock.mockResolvedValue({
      data: [
        {
          person_id: "person-1",
          status: "purchased",
          occasion_id: "occasion-weihnachten",
        },
        {
          person_id: "person-2",
          status: "idea",
          occasion_id: "occasion-weihnachten",
        },
      ],
    });

    const element = await DashboardPage();
    render(element);

    expect(screen.getByText("1 von 2 Personen besorgt")).not.toBeNull();
  });

  it("zeigt den naechsten Mail-Termin, wenn E-Mail bestaetigt ist und user_metadata fehlt", async () => {
    peopleOrderMock.mockResolvedValue({
      data: [
        {
          id: "person-1",
          name: "Oma Erna",
          birthday_day: null,
          birthday_month: null,
          birthday_year: null,
          interests: [],
        },
      ],
    });
    occasionsOrderMock.mockResolvedValue({
      data: [{ id: "occasion-weihnachten", name: "Weihnachten" }],
    });
    giftsSelectMock.mockResolvedValue({
      data: [
        {
          person_id: "person-1",
          status: "idea",
          occasion_id: "occasion-weihnachten",
        },
      ],
    });

    const element = await DashboardPage();
    render(element);

    expect(
      screen.getByText("Nächste Erinnerung per E-Mail: 1. November, 8:00 Uhr"),
    ).not.toBeNull();
  });

  it("blendet den naechsten Mail-Termin aus, wenn die E-Mail nicht bestaetigt ist", async () => {
    emailConfirmedAt = null;
    peopleOrderMock.mockResolvedValue({
      data: [
        {
          id: "person-1",
          name: "Oma Erna",
          birthday_day: null,
          birthday_month: null,
          birthday_year: null,
          interests: [],
        },
      ],
    });
    occasionsOrderMock.mockResolvedValue({
      data: [{ id: "occasion-weihnachten", name: "Weihnachten" }],
    });
    giftsSelectMock.mockResolvedValue({
      data: [
        {
          person_id: "person-1",
          status: "idea",
          occasion_id: "occasion-weihnachten",
        },
      ],
    });

    const element = await DashboardPage();
    render(element);

    // Der Weihnachtsstatus-Block selbst (Fortschrittsbalken) bleibt
    // sichtbar - nur die neue Zeile haengt an der E-Mail-Bestaetigung,
    // nicht die ganze Sektion.
    expect(screen.getByText("0 von 1 Person besorgt")).not.toBeNull();
    expect(screen.queryByText(/Nächste Erinnerung per E-Mail/)).toBeNull();
  });

  it("blendet den naechsten Mail-Termin aus, wenn remind_christmas=false gesetzt ist", async () => {
    userMetadata = { remind_christmas: false };
    peopleOrderMock.mockResolvedValue({
      data: [
        {
          id: "person-1",
          name: "Oma Erna",
          birthday_day: null,
          birthday_month: null,
          birthday_year: null,
          interests: [],
        },
      ],
    });
    occasionsOrderMock.mockResolvedValue({
      data: [{ id: "occasion-weihnachten", name: "Weihnachten" }],
    });
    giftsSelectMock.mockResolvedValue({
      data: [
        {
          person_id: "person-1",
          status: "idea",
          occasion_id: "occasion-weihnachten",
        },
      ],
    });

    const element = await DashboardPage();
    render(element);

    expect(screen.getByText("0 von 1 Person besorgt")).not.toBeNull();
    expect(screen.queryByText(/Nächste Erinnerung per E-Mail/)).toBeNull();
  });

  it("blendet den naechsten Mail-Termin aus, wenn das Konto ein Test-Account ist", async () => {
    appMetadata = { is_test_account: true };
    peopleOrderMock.mockResolvedValue({
      data: [
        {
          id: "person-1",
          name: "Oma Erna",
          birthday_day: null,
          birthday_month: null,
          birthday_year: null,
          interests: [],
          reminders_enabled: true,
        },
      ],
    });
    occasionsOrderMock.mockResolvedValue({
      data: [{ id: "occasion-weihnachten", name: "Weihnachten" }],
    });
    giftsSelectMock.mockResolvedValue({
      data: [
        {
          person_id: "person-1",
          status: "idea",
          occasion_id: "occasion-weihnachten",
        },
      ],
    });

    const element = await DashboardPage();
    render(element);

    expect(screen.getByText("0 von 1 Person besorgt")).not.toBeNull();
    expect(screen.queryByText(/Nächste Erinnerung per E-Mail/)).toBeNull();
  });

  it("blendet den naechsten Mail-Termin aus, wenn alle Weihnachten-Personen reminders_enabled=false haben", async () => {
    peopleOrderMock.mockResolvedValue({
      data: [
        {
          id: "person-1",
          name: "Oma Erna",
          birthday_day: null,
          birthday_month: null,
          birthday_year: null,
          interests: [],
          reminders_enabled: false,
        },
      ],
    });
    occasionsOrderMock.mockResolvedValue({
      data: [{ id: "occasion-weihnachten", name: "Weihnachten" }],
    });
    giftsSelectMock.mockResolvedValue({
      data: [
        {
          person_id: "person-1",
          status: "idea",
          occasion_id: "occasion-weihnachten",
        },
      ],
    });

    const element = await DashboardPage();
    render(element);

    // Der Block bleibt sichtbar (die Person hat eine Weihnachts-Idee),
    // aber die Mail-Zeile nicht: send-christmas-status.ts filtert
    // reminders_enabled=false-Personen komplett raus, bei dieser Person
    // bliebe also niemand uebrig - es wuerde keine Mail verschickt.
    expect(screen.getByText("0 von 1 Person besorgt")).not.toBeNull();
    expect(screen.queryByText(/Nächste Erinnerung per E-Mail/)).toBeNull();
  });

  it("blendet den Weihnachtsstatus aus, wenn niemand eine Weihnachts-Idee hat", async () => {
    peopleOrderMock.mockResolvedValue({ data: [] });
    occasionsOrderMock.mockResolvedValue({
      data: [{ id: "occasion-weihnachten", name: "Weihnachten" }],
    });
    giftsSelectMock.mockResolvedValue({ data: [] });

    const element = await DashboardPage();
    render(element);

    expect(screen.queryByText(/^Weihnachten \d{4}$/)).toBeNull();
  });

  it(
    "filtert Weihnachten/Geburtstag aus der 'Eigene Anlässe'-Karte heraus, " +
      "laesst sie aber im Ideen-Formular-Dropdown",
    async () => {
      peopleOrderMock.mockResolvedValue({
        data: [
          {
            id: "person-1",
            name: "Oma Erna",
            birthday_day: null,
            birthday_month: null,
            birthday_year: null,
            interests: [],
          },
        ],
      });
      occasionsOrderMock.mockResolvedValue({
        data: [
          { id: "occasion-weihnachten", name: "Weihnachten", recurring_day: null, recurring_month: null },
          { id: "occasion-geburtstag", name: "Geburtstag", recurring_day: null, recurring_month: null },
          { id: "occasion-custom", name: "Muttertag", recurring_day: 12, recurring_month: 5 },
        ],
      });
      giftsSelectMock.mockResolvedValue({ data: [] });

      const element = await DashboardPage();
      render(element);

      const heading = screen.getByText("Eigene Anlässe");
      const list = heading.nextElementSibling;
      expect(list?.textContent).toContain("Muttertag");
      expect(list?.textContent).toContain("12. Mai");
      expect(list?.textContent).not.toContain("Weihnachten");
      expect(list?.textContent).not.toContain("Geburtstag");

      // Das Dropdown im Ideen-Formular soll weiterhin alle Anlaesse
      // enthalten, inklusive Weihnachten/Geburtstag (nur die "Eigene
      // Anlässe"-Karte blendet die Systemanlaesse aus).
      fireEvent.click(screen.getByRole("button", { name: "+ Idee erfassen" }));
      const options = screen.getAllByRole("option").map((o) => o.textContent);
      expect(options).toContain("Weihnachten");
      expect(options).toContain("Geburtstag");
      expect(options).toContain("Muttertag");
    },
  );
});

describe("E-Mail-Bestätigungs-Banner", () => {
  it("zeigt das Banner, wenn die E-Mail-Adresse noch nicht bestätigt ist", async () => {
    emailConfirmedAt = null;
    peopleOrderMock.mockResolvedValue({ data: [] });
    occasionsOrderMock.mockResolvedValue({ data: [] });
    giftsSelectMock.mockResolvedValue({ data: [] });

    const element = await DashboardPage();
    render(element);

    expect(screen.getByText(/Bitte bestätige deine E-Mail-Adresse/)).not.toBeNull();
    expect(screen.getByText("Erneut senden")).not.toBeNull();
  });

  it("blendet das Banner aus, wenn die E-Mail-Adresse schon bestätigt ist", async () => {
    emailConfirmedAt = "2026-10-01T00:00:00.000Z";
    peopleOrderMock.mockResolvedValue({ data: [] });
    occasionsOrderMock.mockResolvedValue({ data: [] });
    giftsSelectMock.mockResolvedValue({ data: [] });

    const element = await DashboardPage();
    render(element);

    expect(screen.queryByText(/Bitte bestätige deine E-Mail-Adresse/)).toBeNull();
  });
});
