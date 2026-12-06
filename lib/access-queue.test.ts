import { describe, expect, it } from "vitest";
import { getAccessProfileFlags } from "./access-request";

const base = { id: "p1", email: "owner@example.com", role: "owner", hasMembership: false, hasLogin: true };

describe("access queue flags", () => {
  it("lists pending and owner/staff profiles without membership", () => {
    expect(getAccessProfileFlags({ ...base, role: "pending" }, [])).toMatchObject({ withoutAccess: true });
    expect(getAccessProfileFlags(base, [base])).toMatchObject({ withoutAccess: true });
    expect(getAccessProfileFlags({ ...base, role: "staff" }, [{ ...base, role: "staff" }])).toMatchObject({ withoutAccess: true });
  });

  it("does not flag profiles with membership or developer profiles", () => {
    expect(getAccessProfileFlags({ ...base, hasMembership: true }, [base]).withoutAccess).toBe(false);
    expect(getAccessProfileFlags({ ...base, role: "developer" }, [base]).withoutAccess).toBe(false);
  });

  it("reports duplicate emails and profiles with no Neon Auth login", () => {
    const peers = [base, { ...base, id: "p2", role: "pending", email: "OWNER@example.com", hasLogin: false }];
    expect(getAccessProfileFlags(base, peers)).toMatchObject({ duplicateEmail: true, noLogin: false, matchingProfiles: [{ id: "p1" }, { id: "p2" }] });
    expect(getAccessProfileFlags(peers[1], peers).noLogin).toBe(true);
  });
});
