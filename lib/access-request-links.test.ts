import { describe, expect, it } from "vitest";
import { buildInviteMailtoLink, buildInviteWhatsAppLink, buildRequestWhatsAppLink } from "./access-request-links";

const details = { name: "Asha", email: "asha@example.com", restaurantName: "Cafe Spice", city: "Pune" };

describe("access request contact links", () => {
  it("builds an encoded WhatsApp request link", () => {
    const link = new URL(buildRequestWhatsAppLink("+91 93721-94085", details)!);
    expect(link.hostname).toBe("wa.me");
    expect(link.pathname).toBe("/919372194085");
    expect(link.searchParams.get("text")).toContain("asha@example.com");
  });

  it("builds WhatsApp and mail links for an invite", () => {
    const invite = "http://localhost:3000/signup?invite=abc";
    expect(new URL(buildInviteWhatsAppLink("+91 98765 43210", details, invite)!).pathname).toBe("/919876543210");
    expect(buildInviteWhatsAppLink("", details, invite)).toBeNull();
    const mail = new URL(buildInviteMailtoLink(details, invite));
    expect(mail.protocol).toBe("mailto:");
    expect(mail.pathname).toBe("asha@example.com");
    expect(mail.searchParams.get("body")).toContain(invite);
  });
});
