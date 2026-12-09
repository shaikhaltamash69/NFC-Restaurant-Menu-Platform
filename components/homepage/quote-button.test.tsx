import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuoteButton } from "./quote-button";

describe("QuoteButton", () => {
  it("offers both configured contacts and keeps the first contact as the no-script fallback", () => {
    const html = renderToStaticMarkup(<QuoteButton />);
    expect(html).toContain("wa.me/919372194085");
    expect(html).toContain("wa.me/919136786098");
    expect(html).toContain("+91 93721 94085");
    expect(html).toContain("+91 91367 86098");
    expect(html).toMatch(/<noscript><a href="https:\/\/wa\.me\/919372194085\?text=/);
    expect(html).toContain('aria-expanded="false"');
  });
});
