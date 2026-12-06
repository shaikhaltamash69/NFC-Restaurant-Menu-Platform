"use client";

import * as React from "react";
import { AccessProfiles } from "@/components/dev/access-profiles";
import { AccessRequests } from "@/components/dev/access-requests";
import { createInviteAction, revokeInviteAction } from "@/app/actions/access";

type RestaurantOption = { id: string; name: string };
type InviteRow = { id: string; email: string; member_role: string; restaurant_name: string | null; expires_at: string; used_at: string | null; status: "pending" | "used" | "expired" };
type PendingUser = {
  id: string; email: string | null; full_name: string | null; role: string; created_at: string;
  has_membership: boolean; has_login: boolean; duplicate_count: number;
  matching_profiles: Array<{ id: string; role: string; has_login: boolean }> | string;
};
type RequestRow = {
  id: string; name: string; email: string; phone: string | null; restaurant_name: string;
  city: string | null; message: string | null; status: "new" | "invited" | "rejected" | "spam";
  created_at: string; restaurant_id: string | null; invite_id: string | null; linked_restaurant_name: string | null;
};

export function DevAccessClient({ restaurants, invites, users, requests }: { restaurants: RestaurantOption[]; invites: InviteRow[]; users: PendingUser[]; requests: RequestRow[] }) {
  const [notice, setNotice] = React.useState("");
  const [link, setLink] = React.useState("");
  const [busy, startTransition] = React.useTransition();

  async function create(form: FormData) {
    setNotice(""); setLink("");
    try {
      const result = await createInviteAction({ email: form.get("email"), role: form.get("role"), restaurantId: form.get("restaurantId") });
      setLink(result.link); setNotice("Invitation created. Copy this link now; it will not be shown again.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not create invitation."); }
  }

  return <div className="space-y-10">
    <header><h1 className="text-2xl font-bold">Access</h1><p className="mt-1 text-sm text-zinc-500">Review public requests, resolve existing accounts without access, and create invitations.</p></header>
    <AccessRequests requests={requests} restaurants={restaurants} />
    <AccessProfiles profiles={users} restaurants={restaurants} />

    <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-xl font-bold">Create invite</h2>
      {notice && <p role="status" className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">{notice}</p>}
      {link && <div className="mt-3 flex flex-col gap-2 sm:flex-row"><input readOnly value={link} className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" /><button type="button" onClick={() => navigator.clipboard.writeText(link)} className="rounded-lg bg-[#0a1a33] px-4 py-2 text-sm font-medium text-white">Copy link</button></div>}
      <form action={(form) => startTransition(() => { void create(form); })} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input name="email" type="email" placeholder="owner@example.com" required maxLength={254} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700" />
        <select name="role" required className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"><option value="owner">Owner</option><option value="staff">Staff</option></select>
        <select name="restaurantId" required defaultValue="" className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"><option value="" disabled>Select restaurant</option>{restaurants.map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}</select>
        <button disabled={busy || restaurants.length === 0} className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-zinc-950 disabled:opacity-50">Create invitation</button>
      </form>
    </section>

    <section className="space-y-3"><h2 className="text-xl font-bold">Invitations</h2>{invites.length === 0 ? <p className="text-sm text-zinc-500">No invitations yet.</p> : invites.map((invite) => <div key={invite.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div><p className="font-medium">{invite.email}</p><p className="text-sm text-zinc-500">{invite.member_role} · {invite.restaurant_name ?? "No restaurant"} · expires {new Date(invite.expires_at).toLocaleDateString()}</p></div><div className="flex items-center gap-3"><span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium capitalize dark:bg-zinc-800">{invite.status}</span><button type="button" disabled={busy} onClick={() => startTransition(async () => { await revokeInviteAction(invite.id); location.reload(); })} className="text-sm font-medium text-red-600">Revoke</button></div></div>)}</section>
  </div>;
}
