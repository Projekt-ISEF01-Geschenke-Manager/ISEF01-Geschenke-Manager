// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CopyableLink } from "./copyable-link";
import { ShareLinkForm } from "./share-link-form";
import { SharedLinkItem } from "./shared-link-item";
import { COPY_FEEDBACK_MS } from "@/lib/use-copy-feedback";

vi.mock("@/app/actions/shared-links", () => ({
  createSharedLink: vi.fn().mockResolvedValue({ token: "new-token" }),
  deleteSharedLink: vi.fn().mockResolvedValue(undefined),
}));

const writeText = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function clickCopy(label: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: label }));
  });
}
function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("Kopier-Feedback", () => {
  it.each([
    { title: "Wichtel-/Einladungslink", path: "/wichteln/g/fake-token", label: "Link kopieren", kind: "copyable" },
    { title: "bestehender Freigabelink", path: "/teilen/existing-token", label: "Link kopieren", kind: "shared" },
    { title: "neu erstellter Freigabelink", path: "/teilen/new-token", label: "Kopieren", kind: "new" },
  ])("$title meldet Erfolg nur kurz", async ({ path, label, kind }) => {
    if (kind === "copyable") {
      render(<CopyableLink path={path} />);
    } else if (kind === "shared") {
      render(<ul><SharedLinkItem linkId="link-id" token="existing-token" peopleNames={["Demo"]} createdAt="2026-12-15T00:00:00Z" /></ul>);
    } else {
      const { container } = render(<ShareLinkForm people={[{ id: "p1", name: "Demo" }]} preselectedPersonId="p1" />);
      await act(async () => {
        fireEvent.submit(container.querySelector("form")!);
      });
    }
    await clickCopy(label);
    expect(writeText).toHaveBeenCalledWith(window.location.origin + path);
    expect(screen.getByRole("button", { name: "Kopiert" }).className).toContain("btn-success");
    advance(COPY_FEEDBACK_MS - 1);
    expect(screen.queryByRole("button", { name: "Kopiert" })).not.toBeNull();
    advance(1);
    expect(screen.queryByRole("button", { name: "Kopiert" })).toBeNull();
    expect(screen.getByRole("button", { name: label }).className).not.toContain("btn-success");
  });

  it("startet die Frist bei erneutem erfolgreichen Kopieren neu", async () => {
    render(<CopyableLink path="/wichteln/g/fake-token" />);
    await clickCopy("Link kopieren");
    advance(1500);
    await clickCopy("Kopiert");
    advance(500);
    expect(screen.queryByRole("button", { name: "Kopiert" })).not.toBeNull();
    advance(1500);
    expect(screen.queryByRole("button", { name: "Link kopieren" })).not.toBeNull();
    expect(writeText).toHaveBeenCalledTimes(2);
  });

  it("zeigt bei fehlgeschlagenem Clipboard-Zugriff keinen Erfolg", async () => {
    writeText.mockRejectedValueOnce(new Error("not allowed"));
    render(<CopyableLink path="/wichteln/g/fake-token" />);
    await clickCopy("Link kopieren");
    expect(screen.queryByRole("button", { name: "Kopiert" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Link kopieren" })).not.toBeNull();
  });

  it("ignoriert eine verspätete Antwort eines älteren Kopierversuchs", async () => {
    let finish!: () => void;
    writeText.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
    writeText.mockRejectedValueOnce(new Error("not allowed"));
    render(<CopyableLink path="/wichteln/g/fake-token" />);
    await clickCopy("Link kopieren");
    await clickCopy("Link kopieren");
    await act(async () => { finish(); });
    expect(screen.queryByRole("button", { name: "Kopiert" })).toBeNull();
  });

  it("räumt den Timer beim Unmount auf", async () => {
    const { unmount } = render(<CopyableLink path="/wichteln/g/fake-token" />);
    await clickCopy("Link kopieren");
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
