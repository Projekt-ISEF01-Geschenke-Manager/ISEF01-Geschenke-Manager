// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { WichtelWishList } from "./wichtel-wish-list";
import type { Wish } from "@/app/actions/wichteln-public";

afterEach(() => {
  cleanup();
});

const wishes: Wish[] = [
  { id: "wish-1", title: "Kopfhörer", link: "https://example.com/kopfhoerer" },
  { id: "wish-2", title: "Buch", link: null },
];

describe("WichtelWishList", () => {
  it("zeigt Titel jedes Wunsches", () => {
    render(<WichtelWishList wishes={wishes} editable={false} />);

    expect(screen.getByText("Kopfhörer")).not.toBeNull();
    expect(screen.getByText("Buch")).not.toBeNull();
  });

  it("zeigt den Link, wenn einer gesetzt ist", () => {
    render(<WichtelWishList wishes={wishes} editable={false} />);

    expect(
      document.querySelector('a[href="https://example.com/kopfhoerer"]'),
    ).not.toBeNull();
  });

  it("zeigt im editable-Fall einen Löschen-Button pro Zeile (btn-danger-outline btn-sm)", () => {
    render(<WichtelWishList wishes={wishes} editable onDelete={vi.fn()} />);

    const deleteButtons = screen.getAllByRole("button", { name: /löschen/i });
    expect(deleteButtons).toHaveLength(2);
    expect(deleteButtons[0].className).toContain("btn-danger-outline");
    expect(deleteButtons[0].className).toContain("btn-sm");
  });

  it("zeigt im nicht editierbaren Fall keinen Löschen-Button", () => {
    render(<WichtelWishList wishes={wishes} editable={false} />);

    expect(screen.queryAllByRole("button", { name: /löschen/i })).toHaveLength(0);
  });

  it("ruft onDelete mit der Wunsch-ID des angeklickten Eintrags auf", () => {
    const onDelete = vi.fn();
    render(<WichtelWishList wishes={wishes} editable onDelete={onDelete} />);

    fireEvent.click(screen.getAllByRole("button", { name: /löschen/i })[0]);

    expect(onDelete).toHaveBeenCalledWith("wish-1");
  });

  it("zeigt einen Hinweis, wenn keine Wünsche vorhanden sind", () => {
    render(<WichtelWishList wishes={[]} editable={false} />);

    expect(screen.getByText(/noch keine wünsche/i)).not.toBeNull();
  });
});
