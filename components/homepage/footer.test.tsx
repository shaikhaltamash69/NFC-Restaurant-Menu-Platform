import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Footer } from "./footer";

describe("homepage footer", () => {
  it("shows both configured WhatsApp contacts and computes the current year", () => {
    const html = renderToStaticMarkup(<Footer />);
    expect(html).toContain("wa.me/919372194085");
    expect(html).toContain("wa.me/919136786098");
    expect(html).toContain("+91 93721 94085");
    expect(html).toContain("+91 91367 86098");
    expect(html).toContain(`© ${new Date().getFullYear()} Vyapaar. All rights reserved.`);
    expect(html).toContain("Terms of Service");
    expect(html).toContain("#products");
  });
});
