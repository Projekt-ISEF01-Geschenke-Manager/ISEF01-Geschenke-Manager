import { describe, it, expect } from "vitest";
import { escapeHtml } from "./html";

describe("escapeHtml", () => {
  it("maskiert alle fuenf HTML-Sonderzeichen", () => {
    expect(escapeHtml(`& < > " '`)).toBe("&amp; &lt; &gt; &quot; &#39;");
  });

  it("macht aus einem Script-Tag harmlosen Text", () => {
    expect(escapeHtml("<script>alert(1)</script>")).toBe(
      "&lt;script&gt;alert(1)&lt;/script&gt;",
    );
  });

  it("ersetzt & nur einmal (keine doppelte Maskierung)", () => {
    expect(escapeHtml("Tom & Jerry")).toBe("Tom &amp; Jerry");
  });

  it("laesst normalen Text inkl. Umlauten unveraendert", () => {
    expect(escapeHtml("Bücher über Käse")).toBe("Bücher über Käse");
  });
});
