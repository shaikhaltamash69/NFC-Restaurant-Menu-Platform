"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { assignRestaurantToProfileAction, deleteUnassignedProfileAction } from "@/app/actions/requests";

type RestaurantOption = { id: string; name: string };
type MatchingProfile = { id: string; role: string; has_login: boolean };
type ProfileRow = {
  id: string; email: string | null; full_name: string | null; role: string; created_at: string;
  has_membership: boolean; has_login: boolean; duplicate_count: number; matching_profiles: MatchingProfile[] | string;
};

function matchingProfiles(value: ProfileRow["matching_profiles"]): MatchingProfile[] {
  if (Array.isArray(value)) return value;
  try { return JSON.parse(value) as MatchingProfile[]; } catch { return []; }
}

function ProfileCard({ profile, restaurants }: { profile: ProfileRow; restaurants: RestaurantOption[] }) {
  const router = useRouter();
  const [role, setRole] = React.useState<"owner" | "staff">(profile.role === "staff" ? "staff" : "owner");
  const [restaurantId, setRestaurantId] = React.useState(restaurants[0]?.id ?? "");
  const [error, setError] = React.useState("");
  const [busy, startTransition] = React.useTransition();
  const peers = matchingProfiles(profile.matching_profiles);
  const canDelete = !profile.has_membership && (profile.role === "pending" || !profile.has_login);

  async function assign() {
    setError("");
    try { await assignRestaurantToProfileAction({ userId: profile.id, role, restaurantId }); router.refresh(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not assign this profile."); }
  }
  async function remove() {
    setError("");
    try { await deleteUnassignedProfileAction(profile.id); router.refresh(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not delete this profile."); }
  }

  return <article className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0">
      <h3 className="font-semibold">{profile.full_name || profile.email || "Unnamed profile"}</h3>
      <p className="break-all text-sm text-zinc-600 dark:text-zinc-300">{profile.email || "No email"} · <span className="capitalize">{profile.role}</span></p>
      <p className="break-all font-mono text-xs text-zinc-500">ID: {profile.id}</p>
      <p className="text-xs text-zinc-500">Created {new Date(profile.created_at).toLocaleString()}</p>
      <div className="mt-2 flex flex-wrap gap-2">{Number(profile.duplicate_count) > 1 && <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">Duplicate email</span>}{!profile.has_login && <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-900 dark:bg-red-950 dark:text-red-200">No login (orphan)</span>}{profile.has_membership && <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-900 dark:bg-blue-950 dark:text-blue-200">Has membership</span>}</div>
    </div></div>
    {peers.length > 1 && <details className="rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-950"><summary className="cursor-pointer font-medium">Profiles with the same email ({peers.length})</summary><ul className="mt-2 space-y-1">{peers.map((peer) => <li key={peer.id} className="break-all font-mono text-xs">{peer.id} · {peer.role} · {peer.has_login ? "matches Neon Auth login" : "no Neon Auth login"}</li>)}</ul></details>}
    <div className="flex flex-wrap items-center gap-2"><select aria-label={`Role for ${profile.email ?? profile.id}`} value={role} disabled={profile.role !== "pending"} onChange={(event) => setRole(event.target.value as "owner" | "staff")} className="rounded-lg border border-zinc-300 bg-transparent px-2.5 py-2 text-sm disabled:opacity-60 dark:border-zinc-700"><option value="owner">Owner</option><option value="staff">Staff</option></select><select aria-label={`Restaurant for ${profile.email ?? profile.id}`} value={restaurantId} onChange={(event) => setRestaurantId(event.target.value)} className="max-w-64 rounded-lg border border-zinc-300 bg-transparent px-2.5 py-2 text-sm dark:border-zinc-700">{restaurants.map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}</select><button type="button" disabled={busy || !restaurantId} onClick={() => startTransition(() => { void assign(); })} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">Assign restaurant</button>{canDelete && <button type="button" disabled={busy} onClick={() => startTransition(() => { void remove(); })} className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 dark:border-red-900 dark:text-red-300">Delete profile</button>}</div>
    {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
  </article>;
}

export function AccessProfiles({ profiles, restaurants }: { profiles: ProfileRow[]; restaurants: RestaurantOption[] }) {
  return <section className="space-y-3"><div><h2 className="text-xl font-bold">Accounts without access</h2><p className="text-sm text-zinc-500">Includes pending profiles and owner/staff profiles with no restaurant membership. Assigning a restaurant does not change a role that is already owner or staff.</p></div>
    {profiles.length ? profiles.map((profile) => <ProfileCard key={profile.id} profile={profile} restaurants={restaurants} />) : <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-sm text-zinc-500 dark:border-zinc-700">No accounts without restaurant access.</p>}
    {!restaurants.length && <p className="text-sm text-amber-700 dark:text-amber-300">Create a restaurant before assigning an account.</p>}
  </section>;
}
