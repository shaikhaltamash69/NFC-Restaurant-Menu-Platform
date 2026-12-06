import { describe, expect, it } from "vitest";
import { buildInviteLink } from "./invite-link";

describe("buildInviteLink", () => {
  it("keeps localhost HTTP for local testing", () => {
    expect(buildInviteLink("http://localhost:3000", "abc", undefined)).toBe("http://localhost:3000/signup?invite=abc");
    expect(buildInviteLink("https://localhost:3000", "abc", undefined)).toBe("http://localhost:3000/signup?invite=abc");
    expect(buildInviteLink("http://127.0.0.1:3000", "abc", undefined)).toBe("http://127.0.0.1:3000/signup?invite=abc");
  });

  it("preserves explicitly configured HTTP origins and secures production origins", () => {
    expect(buildInviteLink("http://tapmenu.local", "abc", "http://tapmenu.local")).toBe("http://tapmenu.local/signup?invite=abc");
    expect(buildInviteLink("http://tapmenu.example", "abc", undefined)).toBe("https://tapmenu.example/signup?invite=abc");
  });
});
