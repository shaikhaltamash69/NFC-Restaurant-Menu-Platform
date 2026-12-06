export type AccessDecision = "allow" | "pending" | "unauthorized" | "login";

export interface ResolveAccessInput {
  /** Distinguishes an anonymous request from an authenticated user with no profile. */
  hasSession: boolean;
  profile: { role: string } | null;
  memberships: readonly unknown[];
  route: string;
}

export function resolveAccess({
  hasSession,
  profile,
  memberships,
  route,
}: ResolveAccessInput): AccessDecision {
  if (!hasSession) return "login";
  if (!profile || profile.role === "pending") return "pending";

  if (route === "/dev" || route.startsWith("/dev/")) {
    return profile.role === "developer" ? "allow" : "unauthorized";
  }

  if (route === "/admin" || route.startsWith("/admin/")) {
    if (profile.role === "developer") return "allow";
    if (profile.role !== "owner" && profile.role !== "staff") {
      return "unauthorized";
    }
    return memberships.length > 0 ? "allow" : "pending";
  }

  return "unauthorized";
}
