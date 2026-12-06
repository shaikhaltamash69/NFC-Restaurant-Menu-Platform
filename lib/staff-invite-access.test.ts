import { describe, expect, it } from "vitest";
import { canRevokeStaffInvite, getStaffInviteRestaurantId } from "./staff-invite-access";

describe("owner-scoped staff invitations", () => {
  it("uses only the owner's active restaurant as the invite scope", () => {
    const restaurantId = getStaffInviteRestaurantId({ restaurantId: "restaurant-a", effectiveRole: "owner", authRole: "owner", isImpersonating: false });
    expect(restaurantId).toBe("restaurant-a");
    expect(restaurantId).not.toBe("restaurant-b");
  });

  it("allows revoke only for the invite's restaurant in the current context", () => {
    expect(canRevokeStaffInvite("restaurant-a", "restaurant-a")).toBe(true);
    expect(canRevokeStaffInvite("restaurant-a", "restaurant-b")).toBe(false);
  });

  it("allows developers only while impersonating as owner", () => {
    expect(getStaffInviteRestaurantId({ restaurantId: "restaurant-a", effectiveRole: "owner", authRole: "developer", isImpersonating: true })).toBe("restaurant-a");
    expect(getStaffInviteRestaurantId({ restaurantId: "restaurant-a", effectiveRole: "developer", authRole: "developer", isImpersonating: false })).toBeNull();
    expect(getStaffInviteRestaurantId({ restaurantId: "restaurant-a", effectiveRole: "staff", authRole: "staff", isImpersonating: false })).toBeNull();
  });
});
