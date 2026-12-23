// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/lib/supabase/server", () => ({ requireUser: async () => ({}) }));
vi.mock("@/app/actions/wichteln-admin", () => ({ listGroups: async () => [] }));
vi.mock("@/components/wichtel-group-form", () => ({ WichtelGroupForm: () => null }));

import WichtelnPage from "./page";

afterEach(cleanup);

describe("WichtelnPage", () => {
  it("verweist auch bei schmalen Bildschirmen auf den richtigen Abschnitt", async () => {
    render(await WichtelnPage());
    expect(screen.getByText(/Lege unter „Neue Gruppe anlegen“ eine Gruppe an\./)).not.toBeNull();
  });
});
