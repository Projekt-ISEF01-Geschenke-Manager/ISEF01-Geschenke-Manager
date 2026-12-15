// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PersonSearchList } from "./person-search-list";

afterEach(() => {
  cleanup();
});

const people = [
  {
    id: "person-1",
    name: "Oma Erna",
    birthday: "14. November",
    interests: ["Garten"],
    ideaCount: 3,
    purchasedCount: 2,
  },
  {
    id: "person-2",
    name: "Papa",
    birthday: null,
    interests: [],
    ideaCount: 0,
    purchasedCount: 1,
  },
];

describe("PersonSearchList", () => {
  it("das Suchfeld trägt den vorgeschriebenen Fokusring (#293)", () => {
    render(<PersonSearchList people={people} onAddPerson={() => {}} />);

    const input = screen.getByPlaceholderText("Person suchen …");
    for (const cls of [
      "focus:border-focus-ring",
      "focus:ring-3",
      "focus:ring-focus-ring/25",
      "focus:outline-hidden",
    ]) {
      expect(input.classList.contains(cls)).toBe(true);
    }
  });

  it("ist das Sprungziel #personen des Links „Status je Person ansehen“", () => {
    const { container } = render(<PersonSearchList people={people} onAddPerson={vi.fn()} />);
    expect(container.querySelector("#personen")).toBeTruthy();
  });

  it("zeigt alle Personen mit Ideen- und Geschenke-Zähler", () => {
    render(<PersonSearchList people={people} onAddPerson={() => {}} />);

    expect(screen.getByText("Oma Erna")).not.toBeNull();
    expect(screen.getByText("Papa")).not.toBeNull();
    expect(screen.getByText("3 Ideen · 2 Geschenke")).not.toBeNull();
  });

  it("filtert die Liste nach Namen", () => {
    render(<PersonSearchList people={people} onAddPerson={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText("Person suchen …"), {
      target: { value: "pap" },
    });

    expect(screen.queryByText("Oma Erna")).toBeNull();
    expect(screen.getByText("Papa")).not.toBeNull();
  });

  it("zeigt einen Hinweis, wenn die Suche nichts findet", () => {
    render(<PersonSearchList people={people} onAddPerson={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText("Person suchen …"), {
      target: { value: "niemand" },
    });

    expect(screen.getByText("Keine Person gefunden.")).not.toBeNull();
  });

  it("zeigt ohne Personen den Hinweis, die erste Person anzulegen, ohne Suchfeld", () => {
    render(<PersonSearchList people={[]} onAddPerson={() => {}} />);

    expect(screen.getByText("Lege deine erste Person an.")).not.toBeNull();
    expect(screen.queryByPlaceholderText("Person suchen …")).toBeNull();
  });

  it("bietet immer einen zweiten Weg, eine Person anzulegen (öffnet dasselbe Popup)", () => {
    const onAddPerson = vi.fn();
    render(<PersonSearchList people={people} onAddPerson={onAddPerson} />);

    fireEvent.click(screen.getByText("+ Person anlegen"));

    expect(onAddPerson).toHaveBeenCalledTimes(1);
  });
});
