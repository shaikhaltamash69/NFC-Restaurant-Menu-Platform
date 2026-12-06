"use client";

import * as React from "react";
import { approvePendingUserAction, createInviteAction, rejectPendingUserAction, revokeInviteAction } from "@/app/actions/access";

type RestaurantOption = { id: string; name: string };
type InviteRow = { id: string; email: string; member_role: string; restaurant_name: string | null; expires_at: string; used_at: string | null; status: "pending" | "used" | "expired" };
type PendingUser = { id: string; email: string; full_name: string | null; created_at: string };

export function DevAccessClient({ restaurants, invites, users }: { restaurants: RestaurantOption[]; invites: InviteRow[]; users: PendingUser[] }) {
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

  return <div className="space-y-8">
    <header><h1 className="text-2xl font-bold">Access</h1><p className="mt-1 text-sm text-zinc-500">Create invitations and review accounts waiting for approval.</p></header>
    {notice && <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">{notice}</p>}
    {link && <div className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:flex-row"><input readOnly value={link} className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" /><button type="button" onClick={() => navigator.clipboard.writeText(link)} className="rounded-lg bg-[#0a1a33] px-4 py-2 text-sm font-medium text-white">Copy link</button></div>}

    <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-lg font-semibold">Create invite</h2>
      <form action={(form) => startTransition(() => { void create(form); })} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input name="email" type="email" placeholder="owner@example.com" required maxLength={254} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700" />
        <select name="role" required className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"><option value="owner">Owner</option><option value="staff">Staff</option></select>
        <select name="restaurantId" required defaultValue="" className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"><option value="" disabled>Select restaurant</option>{restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        <button disabled={busy || restaurants.length === 0} className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-zinc-950 disabled:opacity-50">Create invitation</button>
      </form>
    </section>

    <section className="space-y-3"><h2 className="text-lg font-semibold">Invitations</h2>{invites.length === 0 ? <p className="text-sm text-zinc-500">No invitations yet.</p> : invites.map((invite) => <div key={invite.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div><p className="font-medium">{invite.email}</p><p className="text-sm text-zinc-500">{invite.member_role} · {invite.restaurant_name ?? "No restaurant"} · expires {new Date(invite.expires_at).toLocaleDateString()}</p></div><div className="flex items-center gap-3"><span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium capitalize dark:bg-zinc-800">{invite.status}</span><button type="button" disabled={busy} onClick={() => startTransition(async () => { await revokeInviteAction(invite.id); location.reload(); })} className="text-sm font-medium text-red-600">Revoke</button></div></div>)}</section>

    <section className="space-y-3"><h2 className="text-lg font-semibold">Users awaiting approval</h2>{users.length === 0 ? <p className="text-sm text-zinc-500">No pending users.</p> : users.map((user) => <div key={user.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div><p className="font-medium">{user.full_name || user.email}</p><p className="text-sm text-zinc-500">{user.email} · joined {new Date(user.created_at).toLocaleDateString()}</p></div><div className="flex flex-wrap items-center gap-2"><select aria-label={`Role for ${user.email}`} id={`role-${user.id}`} className="rounded-lg border border-zinc-300 bg-transparent px-2 py-1.5 text-sm dark:border-zinc-700"><option value="owner">Owner</option><option value="staff">Staff</option></select><select aria-label={`Restaurant for ${user.email}`} id={`restaurant-${user.id}`} className="max-w-40 rounded-lg border border-zinc-300 bg-transparent px-2 py-1.5 text-sm dark:border-zinc-700">{restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select><button type="button" disabled={busy || !restaurants.length} onClick={() => startTransition(async () => { const role = (document.getElementById(`role-${user.id}`) as HTMLSelectElement).value; const restaurantId = (document.getElementById(`restaurant-${user.id}`) as HTMLSelectElement).value; await approvePendingUserAction({ userId: user.id, role, restaurantId }); location.reload(); })} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white">Approve</button><button type="button" disabled={busy} onClick={() => startTransition(async () => { await rejectPendingUserAction(user.id); location.reload(); })} className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 dark:border-red-900 dark:text-red-300">Reject</button></div></div>)}</section>
  </div>;
}
