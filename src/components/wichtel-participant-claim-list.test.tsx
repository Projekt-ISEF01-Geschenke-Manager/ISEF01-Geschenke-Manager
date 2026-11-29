// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { WichtelParticipantClaimList } from "./wichtel-participant-claim-list";
import type { JoinGroupView } from "@/app/actions/wichteln-public";

// jsdom implementiert <dialog> nur als normales Element, showModal()/close()
// existieren dort nicht einmal als No-op-Stubs - gleiches Muster wie in
// gift-item.test.tsx.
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

const participants: NonNullable<JoinGroupView>["participants"] = [
  { id: "participant-1", name: "Anna", claimed: false },
  { id: "participant-2", name: "Ben", claimed: true },
  { id: "participant-3", name: "Clara", claimed: false },
];

describe("WichtelParticipantClaimList", () => {
  it("rendert alle Namen", () => {
    render(<WichtelParticipantClaimList participants={participants} onClaim={vi.fn()} />);

    expect(screen.getByText("Anna")).not.toBeNull();
    expect(screen.getByText("Ben")).not.toBeNull();
    expect(screen.getByText("Clara")).not.toBeNull();
  });

  it("zeigt bereits bestätigte Namen als nicht anklickbar mit 'schon bestätigt'-Label", () => {
    render(<WichtelParticipantClaimList participants={participants} onClaim={vi.fn()} />);

    // Ben ist bereits bestaetigt - kein anklickbarer Button mit diesem Namen.
    expect(screen.queryByRole("button", { name: /Ben/ })).toBeNull();
    const benLabelHtml = screen.getByText("Ben").closest("[aria-disabled]");
    expect(benLabelHtml).not.toBeNull();
    expect(benLabelHtml?.getAttribute("aria-disabled")).toBe("true");
    expect(within(benLabelHtml as HTMLElement).getByText("schon bestätigt")).not.toBeNull();
  });

  it("öffnet beim Klick auf einen offenen Namen den Bestätigungsdialog", () => {
    render(<WichtelParticipantClaimList participants={participants} onClaim={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /Anna/ }));

    expect(showModalMock).toHaveBeenCalledTimes(1);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/Anna/)).not.toBeNull();
  });

  it("ruft onClaim mit der participantId auf, wenn im Dialog bestätigt wird", async () => {
    const onClaim = vi.fn().mockResolvedValue({ claimToken: "token-123" });
    render(<WichtelParticipantClaimList participants={participants} onClaim={onClaim} />);

    fireEvent.click(screen.getByRole("button", { name: /Anna/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /bin ich/i }));

    await waitFor(() => expect(onClaim).toHaveBeenCalledWith("participant-1"));
  });

  it("zeigt bei Erfolg den persönlichen Link zum Kopieren an", async () => {
    const onClaim = vi.fn().mockResolvedValue({ claimToken: "token-123" });
    render(<WichtelParticipantClaimList participants={participants} onClaim={onClaim} />);

    fireEvent.click(screen.getByRole("button", { name: /Anna/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /bin ich/i }));

    await waitFor(() =>
      expect(within(dialog).getByText(/\/wichteln\/p\/token-123/)).not.toBeNull(),
    );
  });

  it("zeigt den persönlichen Link nach Erfolg als absolute URL mit Kopieren-Button", async () => {
    const onClaim = vi.fn().mockResolvedValue({ claimToken: "token-123" });
    render(<WichtelParticipantClaimList participants={participants} onClaim={onClaim} />);

    fireEvent.click(screen.getByRole("button", { name: /Anna/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /bin ich/i }));

    await waitFor(() =>
      expect(
        within(dialog).getByText(`${window.location.origin}/wichteln/p/token-123`),
      ).not.toBeNull(),
    );
    expect(within(dialog).getByRole("button", { name: /link kopieren/i })).not.toBeNull();
  });

  it("zeigt nach dem Losen statt anklickbarer Namen nur einen Hinweis", () => {
    const onClaim = vi.fn();
    render(
      <WichtelParticipantClaimList participants={participants} drawn onClaim={onClaim} />,
    );

    expect(screen.getByText("Diese Gruppe wurde schon ausgelost.")).not.toBeNull();
    expect(screen.queryByRole("button", { name: /Anna/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Clara/ })).toBeNull();
    expect(onClaim).not.toHaveBeenCalled();
  });

  it("zeigt einen Fehler aus onClaim mit anim-in an, ohne den Dialog für andere Namen zu blockieren", async () => {
    const onClaim = vi
      .fn()
      .mockResolvedValueOnce({ error: "Dieser Name wurde gerade schon bestätigt." })
      .mockResolvedValueOnce({ claimToken: "token-456" });
    render(<WichtelParticipantClaimList participants={participants} onClaim={onClaim} />);

    fireEvent.click(screen.getByRole("button", { name: /Anna/ }));
    let dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /bin ich/i }));

    const errorText = await waitFor(() =>
      within(dialog).getByText("Dieser Name wurde gerade schon bestätigt."),
    );
    expect(errorText.className).toContain("anim-in");

    // Dialog schliessen und einen anderen (offenen) Namen anklicken - der
    // Fehler von Anna darf den Dialog fuer Clara nicht blockieren.
    fireEvent.click(within(dialog).getByRole("button", { name: "Abbrechen" }));
    fireEvent.click(screen.getByRole("button", { name: /Clara/ }));

    dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByText("Dieser Name wurde gerade schon bestätigt.")).toBeNull();
    expect(within(dialog).getByText(/Clara/)).not.toBeNull();

    fireEvent.click(within(dialog).getByRole("button", { name: /bin ich/i }));
    await waitFor(() => expect(onClaim).toHaveBeenCalledWith("participant-3"));
  });
});
