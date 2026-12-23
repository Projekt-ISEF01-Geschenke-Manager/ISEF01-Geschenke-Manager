// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import NotFound from "./not-found";

afterEach(cleanup);

describe("NotFound", () => {
  it("zeigt eine deutsche Fehlerseite mit Navigation und rechtlichen Links", () => {
    render(<NotFound />);
    expect(screen.getByRole("heading", { name: "Seite nicht gefunden" })).not.toBeNull();
    expect(screen.getByRole("link", { name: "Zur Startseite" }).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link", { name: "Impressum" }).getAttribute("href")).toBe("/impressum");
    expect(screen.getByRole("link", { name: "Datenschutz" }).getAttribute("href")).toBe("/datenschutz");
  });
});
