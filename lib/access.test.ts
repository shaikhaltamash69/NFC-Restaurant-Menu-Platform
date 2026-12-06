import { describe, expect, it } from "vitest";
import { resolveAccess } from "./access";

describe("resolveAccess", () => {
  it("sends anonymous requests to login", () => {
    expect(
      resolveAccess({ hasSession: false, profile: null, memberships: [], route: "/admin" })
    ).toBe("login");
  });

  it("marks a missing profile as pending for an authenticated session", () => {
    expect(
      resolveAccess({ hasSession: true, profile: null, memberships: [], route: "/admin" })
    ).toBe("pending");
  });

  it("marks an explicitly pending profile as pending", () => {
    expect(
      resolveAccess({
        hasSession: true,
        profile: { role: "pending" },
        memberships: [],
        route: "/dev",
      })
    ).toBe("pending");
  });

  it("allows developers into both dashboards without memberships", () => {
    for (const route of ["/admin", "/admin/profile", "/dev", "/dev/access"]) {
      expect(
        resolveAccess({
          hasSession: true,
          profile: { role: "developer" },
          memberships: [],
          route,
        })
      ).toBe("allow");
    }
  });

  it("allows owners and staff into admin only with a restaurant membership", () => {
    for (const role of ["owner", "staff"]) {
      expect(
        resolveAccess({
          hasSession: true,
          profile: { role },
          memberships: [{ restaurant_id: "restaurant-1" }],
          route: "/admin/menu",
        })
      ).toBe("allow");
      expect(
        resolveAccess({ hasSession: true, profile: { role }, memberships: [], route: "/admin" })
      ).toBe("pending");
    }
  });

  it("denies restaurant roles from developer routes", () => {
    for (const role of ["owner", "staff"]) {
      expect(
        resolveAccess({
          hasSession: true,
          profile: { role },
          memberships: [{ restaurant_id: "restaurant-1" }],
          route: "/dev",
        })
      ).toBe("unauthorized");
    }
  });

  it("fails closed for unknown roles and routes", () => {
    expect(
      resolveAccess({
        hasSession: true,
        profile: { role: "superuser" },
        memberships: [{ restaurant_id: "restaurant-1" }],
        route: "/admin",
      })
    ).toBe("unauthorized");
    expect(
      resolveAccess({
        hasSession: true,
        profile: { role: "developer" },
        memberships: [],
        route: "/private",
      })
    ).toBe("unauthorized");
  });
});
