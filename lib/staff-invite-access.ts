export interface StaffInviteContext {
  restaurantId: string;
  effectiveRole: string;
  authRole: string;
  isImpersonating: boolean;
}

export function getStaffInviteRestaurantId(context: StaffInviteContext): string | null {
  const isOwner = context.effectiveRole === "owner" && context.authRole !== "developer";
  const isDeveloperImpersonating = context.authRole === "developer" && context.isImpersonating && context.effectiveRole === "owner";
  return isOwner || isDeveloperImpersonating ? context.restaurantId : null;
}

export function canRevokeStaffInvite(contextRestaurantId: string, inviteRestaurantId: string): boolean {
  return contextRestaurantId === inviteRestaurantId;
}
