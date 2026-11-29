// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CopyableLink } from "./copyable-link";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("CopyableLink", () => {
  it("zeigt den Link als absolute URL (mit Origin), nicht nur als relativen Pfad", () => {
    render(<CopyableLink path="/wichteln/p/token-123" />);

    expect(
      screen.getByText(`${window.location.origin}/wichteln/p/token-123`),
    ).not.toBeNull();
  });

  it("kopiert die absolute URL und zeigt danach 'Kopiert'", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<CopyableLink path="/wichteln/g/invite-abc" />);

    fireEvent.click(screen.getByRole("button", { name: /link kopieren/i }));

    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/wichteln/g/invite-abc`,
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /kopiert/i })).not.toBeNull(),
    );
  });
});
