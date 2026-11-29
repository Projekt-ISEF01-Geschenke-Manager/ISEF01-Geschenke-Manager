// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { WichtelAdminPanel } from "./wichtel-admin-panel";
import type { GroupProgress } from "@/app/actions/wichteln-admin";

// jsdom implementiert <dialog> nur als normales Element, showModal()/close()
// existieren dort nicht einmal als No-op-Stubs - gleiches Muster wie in
// gift-item.test.tsx / wichtel-participant-claim-list.test.tsx.
let showModalMock: ReturnType<typeof vi.fn<() => void>>;
let closeMock: ReturnType<typeof vi.fn<(returnValue?: string) => void>>;

beforeEach(() => {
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
  cleanup();
  // @ts-expect-error - jsdom kennt showModal()/close() nativ nicht, Stubs entfernen
  delete HTMLDialogElement.prototype.showModal;
  // @ts-expect-error - siehe oben
  delete HTMLDialogElement.prototype.close;
});

function makeGroup(overrides: Partial<GroupProgress> = {}): GroupProgress {
  return {
    id: "group-1",
    name: "Familie Müller",
    budget: "bis 20 €",
    eventDate: "2026-12-24",
    inviteToken: "invite-token-abc",
    drawnAt: null,
    participants: [
      { id: "p-1", name: "Anna", claimed: true, wishCount: 2 },
      { id: "p-2", name: "Ben", claimed: true, wishCount: 0 },
      { id: "p-3", name: "Clara", claimed: false, wishCount: 1 },
    ],
    exclusions: [],
    ...overrides,
  };
}

function noopActions() {
  return {
    onAddParticipant: vi.fn().mockResolvedValue(undefined),
    onRemoveParticipant: vi.fn().mockResolvedValue(undefined),
    onAddExclusion: vi.fn().mockResolvedValue(undefined),
    onRemoveExclusion: vi.fn().mockResolvedValue(undefined),
    onDraw: vi.fn().mockResolvedValue(undefined),
    onResetAccess: vi.fn().mockResolvedValue(undefined),
    onDeleteGroup: vi.fn().mockResolvedValue(undefined),
  };
}

describe("WichtelAdminPanel", () => {
  it("zeigt pro Teilnehmer:in Name, bestätigt/offen-Status und Anzahl Wünsche - aber nirgends ein Feld, das nach einer Zuordnung aussieht", () => {
    render(<WichtelAdminPanel group={makeGroup()} {...noopActions()} />);

    // Namen tauchen auch als <option> in der Ausschluss-Auswahl auf -
    // gezielt auf den Zeilennamen (<p>) scopen, nicht auf irgendeinen Treffer.
    expect(screen.getByText("Anna", { selector: "p" })).not.toBeNull();
    expect(screen.getByText("Ben", { selector: "p" })).not.toBeNull();
    expect(screen.getByText("Clara", { selector: "p" })).not.toBeNull();

    // Anna und Ben bestaetigt, Clara offen.
    const statusLabels = screen.getAllByText("bestätigt");
    expect(statusLabels.length).toBe(2);
    expect(screen.getByText("offen")).not.toBeNull();

    // Wunschzahl als Zahl, nicht als Inhalt.
    expect(screen.getByText(/2 Wünsche/)).not.toBeNull();
    expect(screen.getByText(/1 Wunsch\b/)).not.toBeNull();

    // Die gesamte sichtbare Textmenge darf nirgends nach einer Zuordnung
    // aussehen (giver/receiver/"bekommt"/"beschenkt" o.ae.) - die zentrale
    // Sicherheits-Zusage des Features gilt auch fuer die UI-Texte selbst.
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/giver|receiver|bekommt .* von|beschenkt von|zieht/i);
  });

  it("'Jetzt auslosen' ist disabled, solange weniger als 3 Teilnehmer:innen bestätigt haben", () => {
    const group = makeGroup({
      participants: [
        { id: "p-1", name: "Anna", claimed: true, wishCount: 0 },
        { id: "p-2", name: "Ben", claimed: false, wishCount: 0 },
        { id: "p-3", name: "Clara", claimed: false, wishCount: 0 },
      ],
    });
    render(<WichtelAdminPanel group={group} {...noopActions()} />);

    const drawButton = screen.getByRole("button", { name: /jetzt auslosen/i });
    expect(drawButton).toHaveProperty("disabled", true);
  });

  it("'Jetzt auslosen' ist aktiv, sobald mindestens 3 Teilnehmer:innen bestätigt haben", () => {
    const group = makeGroup({
      participants: [
        { id: "p-1", name: "Anna", claimed: true, wishCount: 0 },
        { id: "p-2", name: "Ben", claimed: true, wishCount: 0 },
        { id: "p-3", name: "Clara", claimed: true, wishCount: 0 },
      ],
    });
    render(<WichtelAdminPanel group={group} {...noopActions()} />);

    const drawButton = screen.getByRole("button", { name: /jetzt auslosen/i });
    expect(drawButton).toHaveProperty("disabled", false);
  });

  it("'Jetzt auslosen' ist nach dem Losen (drawnAt gesetzt) gar nicht mehr vorhanden", () => {
    const group = makeGroup({ drawnAt: "2026-12-01T10:00:00.000Z" });
    render(<WichtelAdminPanel group={group} {...noopActions()} />);

    expect(screen.queryByRole("button", { name: /jetzt auslosen/i })).toBeNull();
  });

  it("'Zugang zurücksetzen' ruft die Aktion mit der participantId auf und zeigt nie einen Token an", async () => {
    const actions = noopActions();
    actions.onResetAccess.mockResolvedValue(undefined);
    render(<WichtelAdminPanel group={makeGroup()} {...actions} />);

    const annaRowHtml = screen.getByText("Anna", { selector: "p" }).closest("li") as HTMLElement;
    fireEvent.click(within(annaRowHtml).getByRole("button", { name: /zugang zurücksetzen/i }));
    // Erst ein Bestätigungs-Popup - der Klick allein setzt noch nichts zurück.
    expect(actions.onResetAccess).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: /zugang zurücksetzen/i });
    fireEvent.click(within(dialog).getByRole("button", { name: /^zurücksetzen$/i }));

    await waitFor(() => expect(actions.onResetAccess).toHaveBeenCalledWith("p-1"));

    // Ergebnis enthaelt nie ein token-foermiges Feld/Text - weder vorher
    // noch nachher.
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/claim_token|claimToken/i);
  });

  it("'Zugang zurücksetzen' ruft nichts auf, wenn im Popup abgebrochen wird", () => {
    const actions = noopActions();
    render(<WichtelAdminPanel group={makeGroup()} {...actions} />);

    const annaRowHtml = screen.getByText("Anna", { selector: "p" }).closest("li") as HTMLElement;
    fireEvent.click(within(annaRowHtml).getByRole("button", { name: /zugang zurücksetzen/i }));
    const dialog = screen.getByRole("dialog", { name: /zugang zurücksetzen/i });
    fireEvent.click(within(dialog).getByRole("button", { name: "Abbrechen" }));

    expect(actions.onResetAccess).not.toHaveBeenCalled();
  });

  it("bietet 'Zugang zurücksetzen' nur für bestätigte Namen an", () => {
    render(<WichtelAdminPanel group={makeGroup()} {...noopActions()} />);

    const annaRowHtml = screen.getByText("Anna", { selector: "p" }).closest("li") as HTMLElement; // claimed
    const claraRowHtml = screen.getByText("Clara", { selector: "p" }).closest("li") as HTMLElement; // offen
    expect(
      within(annaRowHtml).getByRole("button", { name: /zugang zurücksetzen/i }),
    ).not.toBeNull();
    expect(
      within(claraRowHtml).queryByRole("button", { name: /zugang zurücksetzen/i }),
    ).toBeNull();
  });

  it("zeigt beim Entfernen eines bereits bestätigten Namens vorher den Warnhinweis aus dem Design-Doc", () => {
    render(<WichtelAdminPanel group={makeGroup()} {...noopActions()} />);

    const annaRowHtml = screen.getByText("Anna", { selector: "p" }).closest("li") as HTMLElement; // Anna: claimed = true
    fireEvent.click(within(annaRowHtml).getByRole("button", { name: /entfernen/i }));

    const dialog = screen.getByRole("dialog", { name: /entfernen/i });
    expect(
      within(dialog).getByText(/verliert damit ihren zugang zu dieser wichtel-runde/i),
    ).not.toBeNull();
  });

  it("zeigt beim Entfernen eines noch nicht bestätigten Namens keinen Zugangs-Warnhinweis", () => {
    render(<WichtelAdminPanel group={makeGroup()} {...noopActions()} />);

    const claraRowHtml = screen.getByText("Clara", { selector: "p" }).closest("li") as HTMLElement; // Clara: claimed = false
    fireEvent.click(within(claraRowHtml).getByRole("button", { name: /entfernen/i }));

    const dialog = screen.getByRole("dialog", { name: /entfernen/i });
    expect(
      within(dialog).queryByText(/verliert damit ihren zugang zu dieser wichtel-runde/i),
    ).toBeNull();
  });

  it("ruft onRemoveParticipant erst nach Bestätigung im Popup auf", async () => {
    const actions = noopActions();
    render(<WichtelAdminPanel group={makeGroup()} {...actions} />);

    const claraRowHtml = screen.getByText("Clara", { selector: "p" }).closest("li") as HTMLElement;
    fireEvent.click(within(claraRowHtml).getByRole("button", { name: /entfernen/i }));
    expect(actions.onRemoveParticipant).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog", { name: /entfernen/i });
    fireEvent.click(within(dialog).getByRole("button", { name: /^entfernen$/i }));

    await waitFor(() => expect(actions.onRemoveParticipant).toHaveBeenCalledWith("p-3"));
  });

  it("fügt über zwei Auswahlfelder einen Ausschluss hinzu", async () => {
    const actions = noopActions();
    render(<WichtelAdminPanel group={makeGroup()} {...actions} />);

    const selectsHtml = screen.getAllByRole("combobox") as HTMLSelectElement[];
    expect(selectsHtml.length).toBeGreaterThanOrEqual(2);
    fireEvent.change(selectsHtml[0], { target: { value: "p-1" } });
    fireEvent.change(selectsHtml[1], { target: { value: "p-2" } });
    fireEvent.click(screen.getByRole("button", { name: /ausschluss hinzufügen/i }));

    await waitFor(() =>
      expect(actions.onAddExclusion).toHaveBeenCalledWith("p-1", "p-2"),
    );
  });

  it("zeigt bestehende Ausschlusspaare mit Entfernen-Button, nur solange drawnAt noch null ist", () => {
    const group = makeGroup({
      exclusions: [{ id: "excl-1", participantAId: "p-1", participantBId: "p-2" }],
    });
    const { rerender } = render(<WichtelAdminPanel group={group} {...noopActions()} />);

    const exclusionSectionHtml = screen
      .getByRole("heading", { name: /ausschlüsse/i })
      .closest("section") as HTMLElement;
    const pairEntry = within(exclusionSectionHtml).getByText(/Anna.*Ben|Ben.*Anna/);
    expect(pairEntry).not.toBeNull();
    expect(
      within(exclusionSectionHtml).getByRole("button", { name: /^entfernen$/i }),
    ).not.toBeNull();

    const drawnGroup = makeGroup({
      drawnAt: "2026-12-01T10:00:00.000Z",
      exclusions: [{ id: "excl-1", participantAId: "p-1", participantBId: "p-2" }],
    });
    rerender(<WichtelAdminPanel group={drawnGroup} {...noopActions()} />);

    const drawnExclusionSectionHtml = screen
      .getByRole("heading", { name: /ausschlüsse/i })
      .closest("section") as HTMLElement;

    // Nach dem Losen sind Ausschluesse festgeschrieben: kein
    // Entfernen-Button mehr fuer das bestehende Paar, und kein Formular mehr,
    // um einen neuen Ausschluss anzulegen - das Paar selbst bleibt aber
    // sichtbar (zeigt keine Zuordnung, nur eine Einschraenkung).
    expect(
      within(drawnExclusionSectionHtml).queryByRole("button", { name: /^entfernen$/i }),
    ).toBeNull();
    expect(
      within(drawnExclusionSectionHtml).getByText(/Anna.*Ben|Ben.*Anna/),
    ).not.toBeNull();
    expect(screen.queryAllByRole("combobox").length).toBe(0);
  });

  it("zeigt den Entfernen-Button pro Teilnehmer:in nicht mehr, sobald die Gruppe ausgelost ist", () => {
    const group = makeGroup({ drawnAt: "2026-12-01T10:00:00.000Z" });
    render(<WichtelAdminPanel group={group} {...noopActions()} />);

    const annaRowHtml = screen.getByText("Anna", { selector: "p" }).closest("li") as HTMLElement;
    expect(within(annaRowHtml).queryByRole("button", { name: /^entfernen$/i })).toBeNull();
  });

  it("zeigt 'Zugang zurücksetzen' nach dem Losen für niemanden mehr an (auch nicht für bestätigte Namen)", () => {
    const group = makeGroup({ drawnAt: "2026-12-01T10:00:00.000Z" });
    render(<WichtelAdminPanel group={group} {...noopActions()} />);

    // Sonst koennte die Organisator:in den Namen ueber den Gruppen-Link
    // selbst neu bestaetigen und die fremde Zuordnung lesen.
    expect(screen.queryByRole("button", { name: /zugang zurücksetzen/i })).toBeNull();
  });

  it("zeigt kein Formular zum Hinzufügen neuer Teilnehmer:innen mehr, sobald die Gruppe ausgelost ist", () => {
    const group = makeGroup({ drawnAt: "2026-12-01T10:00:00.000Z" });
    render(<WichtelAdminPanel group={group} {...noopActions()} />);

    expect(screen.queryByPlaceholderText(/z\. b\. david/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /^hinzufügen$/i })).toBeNull();
  });

  it("löscht die Gruppe erst nach Bestätigung im Popup", async () => {
    const actions = noopActions();
    render(<WichtelAdminPanel group={makeGroup()} {...actions} />);

    fireEvent.click(screen.getByRole("button", { name: /^gruppe löschen$/i }));
    expect(actions.onDeleteGroup).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog", { name: /gruppe löschen/i });
    fireEvent.click(within(dialog).getByRole("button", { name: /^löschen$/i }));

    await waitFor(() => expect(actions.onDeleteGroup).toHaveBeenCalled());
  });
});
