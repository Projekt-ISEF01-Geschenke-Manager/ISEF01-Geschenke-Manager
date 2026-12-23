import { describe, it, expect, vi, beforeEach } from "vitest";

const listUsersMock = vi.fn();
const updateUserByIdMock = vi.fn();
const sendEmailMock = vi.fn();

type QueryResult = { data: unknown; error: { message: string } | null };

// Fuer "gifts" (und jede andere rein thenable-basierte Query ohne
// .maybeSingle()) - gleiches Muster wie send-birthday-reminders.test.ts.
function makeThenableBuilder(result: QueryResult) {
  const builder: {
    select: ReturnType<typeof vi.fn>;
    eq: ReturnType<typeof vi.fn>;
    then: (resolve: (value: QueryResult) => void) => void;
  } = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    then: (resolve) => resolve(result),
  };
  return builder;
}

// Fuer "occasions" - endet auf .maybeSingle() statt direktem await auf dem
// Builder selbst.
function makeMaybeSingleBuilder(result: QueryResult) {
  const builder: {
    select: ReturnType<typeof vi.fn>;
    eq: ReturnType<typeof vi.fn>;
    maybeSingle: ReturnType<typeof vi.fn>;
  } = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    maybeSingle: vi.fn(() => Promise.resolve(result)),
  };
  return builder;
}

const occasionsQueue: ReturnType<typeof makeMaybeSingleBuilder>[] = [];
const giftsQueue: ReturnType<typeof makeThenableBuilder>[] = [];

function queueOccasion(data: unknown, error: { message: string } | null = null) {
  const builder = makeMaybeSingleBuilder({ data, error });
  occasionsQueue.push(builder);
  return builder;
}

function queueGifts(data: unknown, error: { message: string } | null = null) {
  const builder = makeThenableBuilder({ data, error });
  giftsQueue.push(builder);
  return builder;
}

const fromMock = vi.fn((table: string) => {
  if (table === "occasions") {
    const builder = occasionsQueue.shift();
    if (!builder) throw new Error("unerwarteter occasions-Aufruf ohne Queue-Eintrag");
    return builder;
  }
  if (table === "gifts") {
    const builder = giftsQueue.shift();
    if (!builder) throw new Error("unerwarteter gifts-Aufruf ohne Queue-Eintrag");
    return builder;
  }
  throw new Error(`unerwartete Tabelle: ${table}`);
});

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    auth: {
      admin: {
        listUsers: (...args: unknown[]) => listUsersMock(...args),
        updateUserById: (...args: unknown[]) => updateUserByIdMock(...args),
      },
    },
    from: (table: string) => fromMock(table),
  }),
}));

vi.mock("@/lib/resend", () => ({
  sendEmail: (...args: unknown[]) => sendEmailMock(...args),
}));

const { sendChristmasStatusOverview } = await import("./send-christmas-status");

function confirmedUser(overrides: Record<string, unknown> = {}) {
  return {
    id: "user-1",
    email: "jemand@example.de",
    email_confirmed_at: "2026-01-01T00:00:00Z",
    app_metadata: {},
    user_metadata: {},
    ...overrides,
  };
}

// Ein Geschenk mit purchased-Status fuer eine Person - Standardfall fuer
// Tests, die nur pruefen wollen, dass die Mail ueberhaupt verschickt wird.
function onePurchasedGift() {
  return [{ person_id: "p1", status: "purchased", people: { id: "p1", name: "Anna", reminders_enabled: true } }];
}

describe("sendChristmasStatusOverview", () => {
  beforeEach(() => {
    listUsersMock.mockReset();
    updateUserByIdMock.mockReset().mockResolvedValue({ error: null });
    sendEmailMock.mockReset().mockResolvedValue(undefined);
    fromMock.mockClear();
    occasionsQueue.length = 0;
    giftsQueue.length = 0;
  });

  it("tut nichts, wenn heute keiner der drei Zieltage ist", async () => {
    await sendChristmasStatusOverview(new Date("2026-11-02"));

    expect(listUsersMock).not.toHaveBeenCalled();
  });

  it("maskiert HTML in Personennamen", async () => {
    listUsersMock
      .mockResolvedValueOnce({ data: { users: [confirmedUser()] }, error: null })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });
    queueOccasion({ id: "occ-1" });
    queueGifts([
      { person_id: "p1", status: "purchased", people: { id: "p1", name: "<b>Anna</b>", reminders_enabled: true } },
    ]);

    await sendChristmasStatusOverview(new Date("2026-12-01"));

    const html = sendEmailMock.mock.calls[0][0].html as string;
    expect(html).toContain("&lt;b&gt;Anna&lt;/b&gt;");
    expect(html).not.toContain("<b>Anna</b>");
  });

  it.each([["2026-11-01"], ["2026-12-01"], ["2026-12-15"]])(
    "laeuft am Zieltag %s",
    async (dateStr) => {
      listUsersMock
        .mockResolvedValueOnce({ data: { users: [confirmedUser()] }, error: null })
        .mockResolvedValueOnce({ data: { users: [] }, error: null });
      queueOccasion({ id: "occ-1" });
      queueGifts(onePurchasedGift());

      await sendChristmasStatusOverview(new Date(dateStr));

      expect(sendEmailMock).toHaveBeenCalledWith(
        expect.objectContaining({ subject: expect.stringContaining("Weihnachts-Statusübersicht") }),
      );
    },
  );

  it("ueberspringt Personen mit reminders_enabled=false", async () => {
    listUsersMock
      .mockResolvedValueOnce({ data: { users: [confirmedUser()] }, error: null })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });
    queueOccasion({ id: "occ-1" });
    // Die Datenbank filtert reminders_enabled=false bereits im Query heraus
    // (eq("people.reminders_enabled", true)) - die einzige Person dieses
    // Kontos hat Erinnerungen deaktiviert, die Query liefert also leer.
    const giftsBuilder = queueGifts([]);

    await sendChristmasStatusOverview(new Date("2026-12-01"));

    expect(giftsBuilder.eq).toHaveBeenCalledWith("people.reminders_enabled", true);
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("ueberspringt Konten mit remind_christmas=false", async () => {
    listUsersMock
      .mockResolvedValueOnce({
        data: { users: [confirmedUser({ user_metadata: { remind_christmas: false } })] },
        error: null,
      })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });

    await sendChristmasStatusOverview(new Date("2026-12-01"));

    expect(sendEmailMock).not.toHaveBeenCalled();
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("ueberspringt Test-Accounts", async () => {
    listUsersMock
      .mockResolvedValueOnce({
        data: { users: [confirmedUser({ app_metadata: { is_test_account: true } })] },
        error: null,
      })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });

    await sendChristmasStatusOverview(new Date("2026-12-01"));

    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("ueberspringt unbestaetigte Konten", async () => {
    listUsersMock
      .mockResolvedValueOnce({
        data: { users: [confirmedUser({ email_confirmed_at: null })] },
        error: null,
      })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });

    await sendChristmasStatusOverview(new Date("2026-12-01"));

    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("verschickt keine Mail, wenn kein Weihnachten-Anlass existiert (umbenannt/geloescht)", async () => {
    listUsersMock
      .mockResolvedValueOnce({ data: { users: [confirmedUser()] }, error: null })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });
    queueOccasion(null);

    await sendChristmasStatusOverview(new Date("2026-12-01"));

    expect(sendEmailMock).not.toHaveBeenCalled();
    // Dedup-Marker wird trotzdem gesetzt (siehe processAccount-Kommentar) -
    // ein Konto ohne Weihnachten-Anlass soll bei einem erneuten Trigger am
    // selben Zieltag nicht nochmal erfolglos geprueft werden.
    expect(updateUserByIdMock).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({
        user_metadata: expect.objectContaining({ last_christmas_status_date: "2026-12-01" }),
      }),
    );
  });

  it("verschickt keine Mail, wenn niemand ein Weihnachten-Geschenk hat", async () => {
    listUsersMock
      .mockResolvedValueOnce({ data: { users: [confirmedUser()] }, error: null })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });
    queueOccasion({ id: "occ-1" });
    queueGifts([]);

    await sendChristmasStatusOverview(new Date("2026-12-01"));

    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("zeigt 'besorgt' nur bei mindestens einem purchased-Geschenk, Personen mit nur 'given'-Geschenken fehlen", async () => {
    listUsersMock
      .mockResolvedValueOnce({ data: { users: [confirmedUser()] }, error: null })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });
    queueOccasion({ id: "occ-1" });
    queueGifts([
      { person_id: "pA", status: "purchased", people: { id: "pA", name: "Anna", reminders_enabled: true } },
      { person_id: "pB", status: "given", people: { id: "pB", name: "Bert", reminders_enabled: true } },
    ]);

    await sendChristmasStatusOverview(new Date("2026-12-01"));

    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    const html = sendEmailMock.mock.calls[0][0].html as string;

    expect(html).toContain(">Geschenk besorgt<");
    expect(html).toContain("Anna");
    expect(html).not.toContain("Bert");
  });

  it("zeigt offene Aufgaben pro Person und Geschenkidee (A7-02), auch bei besorgten Geschenken", async () => {
    listUsersMock
      .mockResolvedValueOnce({ data: { users: [confirmedUser()] }, error: null })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });
    queueOccasion({ id: "occ-1" });
    const anna = { id: "p1", name: "Anna", reminders_enabled: true };
    const gift = (title: string, status: string, tasks: { title: string; user_id: string; done: boolean }[]) =>
      ({ person_id: "p1", people: anna, title, status, gift_tasks: tasks });
    const task = (title: string, done = false, user_id = "user-1") => ({ title, done, user_id });
    const giftsBuilder = queueGifts([
      gift("<Buch>", "purchased", [task("Einpacken & Karte"), task("Fertig", true), task("Fremde Aufgabe", false, "user-2")]),
      gift("Spiel", "idea", [task("Noch bestellen")]),
      gift("Alte Idee", "given", [task("Historische Aufgabe")]),
      gift("Ohne Aufgabe", "idea", []),
      {
        person_id: "p2", status: "idea", title: "Andere Idee",
        people: { id: "p2", name: "Bert", reminders_enabled: true },
        gift_tasks: [task("Berts Aufgabe")],
      },
      {
        person_id: "p3", status: "purchased", title: "Keine offene Aufgabe",
        people: { id: "p3", name: "Clara", reminders_enabled: true },
        gift_tasks: [task("Erledigte Aufgabe", true)],
      },
    ]);
    await sendChristmasStatusOverview(new Date("2026-12-01"));
    expect(giftsBuilder.select).toHaveBeenCalledWith(
      "person_id, status, title, people!inner(id, name, reminders_enabled), gift_tasks(user_id, title, done)",
    );
    expect(giftsBuilder.eq).toHaveBeenCalledWith("user_id", "user-1");
    expect(giftsBuilder.eq).toHaveBeenCalledWith("occasion_id", "occ-1");
    expect(giftsBuilder.eq).toHaveBeenCalledWith("people.user_id", "user-1");
    expect(giftsBuilder.eq).toHaveBeenCalledWith("gift_tasks.user_id", "user-1");
    expect(giftsBuilder.eq).toHaveBeenCalledWith("gift_tasks.done", false);
    const html = sendEmailMock.mock.calls[0][0].html as string;
    expect(html).toContain("2 von 3");
    expect(html).toContain("&lt;Buch&gt;");
    expect(html).toContain("Einpacken &amp; Karte");
    expect(html).toContain("Noch bestellen");
    expect(html).toContain("Berts Aufgabe");
    expect(html).toContain("Clara");
    expect(html.match(/Offene Aufgaben:/g)).toHaveLength(2);
    expect(html.indexOf("Anna")).toBeLessThan(html.indexOf("Noch bestellen"));
    expect(html.indexOf("Noch bestellen")).toBeLessThan(html.indexOf("Bert"));
    expect(html.indexOf("Bert")).toBeLessThan(html.indexOf("Berts Aufgabe"));
    for (const hidden of ["<Buch>", "Fertig", "Fremde Aufgabe", "Historische Aufgabe", "Ohne Aufgabe", "Erledigte Aufgabe"]) {
      expect(html).not.toContain(hidden);
    }
  });

  it("meldet fehlgeschlagenen Geschenk-/Aufgaben-Query und schreibt keinen Marker", async () => {
    listUsersMock
      .mockResolvedValueOnce({ data: { users: [confirmedUser()] }, error: null })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });
    queueOccasion({ id: "occ-1" });
    queueGifts(null, { message: "Aufgaben nicht erreichbar" });
    await expect(sendChristmasStatusOverview(new Date("2026-12-01"))).rejects.toThrow("Aufgaben nicht erreichbar");
    expect(sendEmailMock).not.toHaveBeenCalled();
    expect(updateUserByIdMock).not.toHaveBeenCalled();
  });

  it("setzt last_christmas_status_date und ueberspringt beim zweiten Lauf am selben Tag", async () => {
    listUsersMock
      .mockResolvedValueOnce({ data: { users: [confirmedUser()] }, error: null })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });
    queueOccasion({ id: "occ-1" });
    queueGifts(onePurchasedGift());

    await sendChristmasStatusOverview(new Date("2026-12-01"));

    expect(updateUserByIdMock).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({
        user_metadata: expect.objectContaining({ last_christmas_status_date: "2026-12-01" }),
      }),
    );

    sendEmailMock.mockClear();
    listUsersMock
      .mockReset()
      .mockResolvedValueOnce({
        data: {
          users: [confirmedUser({ user_metadata: { last_christmas_status_date: "2026-12-01" } })],
        },
        error: null,
      })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });

    await sendChristmasStatusOverview(new Date("2026-12-01"));

    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("ueberspringt den Dedup-Marker eines ANDEREN Zieltags (z. B. 1.12. blockiert den 15.12.-Lauf nicht)", async () => {
    listUsersMock
      .mockResolvedValueOnce({
        data: {
          users: [confirmedUser({ user_metadata: { last_christmas_status_date: "2026-12-01" } })],
        },
        error: null,
      })
      .mockResolvedValueOnce({ data: { users: [] }, error: null });
    queueOccasion({ id: "occ-1" });
    queueGifts(onePurchasedGift());

    await sendChristmasStatusOverview(new Date("2026-12-15"));

    expect(sendEmailMock).toHaveBeenCalled();
  });
});
