"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { approveAccessRequestAction, deleteAccessRequestAction, purgeHandledAccessRequestsAction, reopenAccessRequestAction, updateAccessRequestStatusAction } from "@/app/actions/requests";

type RestaurantOption = { id: string; name: string };
type RequestRow = {
  id: string; name: string; email: string; phone: string | null; restaurant_name: string;
  city: string | null; message: string | null; status: "new" | "invited" | "rejected" | "spam";
  created_at: string; restaurant_id: string | null; invite_id: string | null; linked_restaurant_name: string | null;
};
type InviteOutcome = { inviteLink: string; whatsappLink: string | null; mailtoLink: string };
type StatusTab = RequestRow["status"];

function RequestCard({ row, restaurants, onOutcome }: { row: RequestRow; restaurants: RestaurantOption[]; onOutcome: (value: InviteOutcome) => void }) {
  const router = useRouter();
  const [mode, setMode] = React.useState<"create" | "existing">("create");
  const [restaurantName, setRestaurantName] = React.useState(row.restaurant_name);
  const [slug, setSlug] = React.useState("");
  const [city, setCity] = React.useState(row.city ?? "");
  const [restaurantId, setRestaurantId] = React.useState(restaurants[0]?.id ?? "");
  const [error, setError] = React.useState("");
  const [busy, startTransition] = React.useTransition();

  async function approve() {
    setError("");
    try {
      const result = await approveAccessRequestAction({ id: row.id, mode, restaurantId: mode === "existing" ? restaurantId : undefined, restaurantName, slug: slug || undefined, city });
      onOutcome(result);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not approve this request.");
    }
  }

  async function setStatus(status: "rejected" | "spam") {
    setError("");
    try { await updateAccessRequestStatusAction({ id: row.id, status }); router.refresh(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not update this request."); }
  }

  async function reopen() {
    setError("");
    try { const result = await reopenAccessRequestAction(row.id); onOutcome(result); router.refresh(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not create a replacement invitation."); }
  }

  async function remove() {
    setError("");
    try { await deleteAccessRequestAction(row.id); router.refresh(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not delete this request."); }
  }

  return <article className="space-y-4 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-semibold">{row.name} <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium capitalize dark:bg-zinc-800">{row.status}</span></h3>
        <p className="break-all text-sm text-zinc-600 dark:text-zinc-300">{row.email}{row.phone ? ` · ${row.phone}` : ""}</p>
        <p className="text-sm text-zinc-600 dark:text-zinc-300">{row.restaurant_name}{row.city ? ` · ${row.city}` : ""}{row.linked_restaurant_name ? ` · linked to ${row.linked_restaurant_name}` : ""}</p>
        <p className="text-xs text-zinc-500">Submitted {new Date(row.created_at).toLocaleString()}</p>
        {row.message && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-zinc-700 dark:text-zinc-200">{row.message}</p>}
      </div>
      <button type="button" disabled={busy} onClick={() => startTransition(() => { void remove(); })} className="text-sm font-medium text-red-600">Delete</button>
    </div>

    {row.status === "new" && <div className="space-y-3 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-950">
      <h4 className="text-sm font-semibold">Approve and invite</h4>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="inline-flex items-center gap-2"><input type="radio" checked={mode === "create"} onChange={() => setMode("create")} />Create restaurant</label>
        <label className="inline-flex items-center gap-2"><input type="radio" checked={mode === "existing"} onChange={() => setMode("existing")} disabled={!restaurants.length} />Use existing restaurant</label>
      </div>
      {mode === "create" ? <div className="grid gap-2 sm:grid-cols-3">
        <label className="text-xs text-zinc-500">Restaurant name<input value={restaurantName} onChange={(event) => setRestaurantName(event.target.value)} maxLength={140} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-2.5 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100" /></label>
        <label className="text-xs text-zinc-500">URL slug (optional)<input value={slug} onChange={(event) => setSlug(event.target.value)} maxLength={80} placeholder="generated from name" className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-2.5 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100" /></label>
        <label className="text-xs text-zinc-500">City<input value={city} onChange={(event) => setCity(event.target.value)} maxLength={100} className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-2.5 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100" /></label>
      </div> : <label className="block text-xs text-zinc-500">Restaurant<select value={restaurantId} onChange={(event) => setRestaurantId(event.target.value)} className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-2.5 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">{restaurants.map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}</select></label>}
      <button type="button" disabled={busy || (mode === "existing" && !restaurantId)} onClick={() => startTransition(() => { void approve(); })} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Working…" : "Approve and invite"}</button>
      <button type="button" disabled={busy} onClick={() => startTransition(() => { void setStatus("rejected"); })} className="ml-2 rounded-lg border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-700">Reject</button>
      <button type="button" disabled={busy} onClick={() => startTransition(() => { void setStatus("spam"); })} className="ml-2 rounded-lg border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-700">Mark spam</button>
    </div>}
    {row.status === "invited" && <button type="button" disabled={busy} onClick={() => startTransition(() => { void reopen(); })} className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700">Re-send invite (revoke old link)</button>}
    {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
  </article>;
}

export function AccessRequests({ requests, restaurants }: { requests: RequestRow[]; restaurants: RestaurantOption[] }) {
  const [tab, setTab] = React.useState<StatusTab>("new");
  const [search, setSearch] = React.useState("");
  const [outcome, setOutcome] = React.useState<InviteOutcome | null>(null);
  const [purgeNotice, setPurgeNotice] = React.useState("");
  const [purgeBusy, startPurge] = React.useTransition();
  const newCount = requests.filter((request) => request.status === "new").length;
  const filtered = requests.filter((request) => request.status === tab && `${request.name} ${request.email} ${request.restaurant_name} ${request.city ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  const tabs: Array<{ key: StatusTab; label: string }> = [{ key: "new", label: `New (${newCount})` }, { key: "invited", label: "Invited" }, { key: "rejected", label: "Rejected" }, { key: "spam", label: "Spam" }];

  return <section className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-bold">Access requests {newCount > 0 && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-sm text-zinc-950">{newCount} new</span>}</h2><p className="text-sm text-zinc-500">Public requests do not create login accounts. Handled requests are retained for 90 days.</p></div><div className="flex flex-wrap gap-2"><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search requests" className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900" /><button type="button" disabled={purgeBusy} onClick={() => startPurge(async () => { try { const result = await purgeHandledAccessRequestsAction(); setPurgeNotice(`Purged ${result.deleted} handled requests older than 90 days.`); } catch { setPurgeNotice("Could not purge handled requests."); } })} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium dark:border-zinc-700">{purgeBusy ? "Purging…" : "Purge handled requests older than 90 days"}</button></div>
    </div>
    {purgeNotice && <p role="status" className="text-sm text-zinc-600 dark:text-zinc-300">{purgeNotice}</p>}
    <div role="tablist" aria-label="Access request status" className="flex flex-wrap gap-2">{tabs.map((item) => <button type="button" role="tab" aria-selected={tab === item.key} key={item.key} onClick={() => setTab(item.key)} className={`rounded-lg px-3 py-2 text-sm font-medium ${tab === item.key ? "bg-[#0a1a33] text-white" : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"}`}>{item.label}</button>)}</div>
    {outcome && <div role="status" className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30"><p className="font-semibold text-emerald-900 dark:text-emerald-100">Invite is ready. Copy it now; it will not be stored in readable form.</p><div className="flex flex-wrap gap-2"><input readOnly value={outcome.inviteLink} className="min-w-0 flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm text-zinc-900" /><button type="button" onClick={() => navigator.clipboard.writeText(outcome.inviteLink)} className="rounded-lg bg-[#0a1a33] px-4 py-2 text-sm font-medium text-white">Copy</button>{outcome.whatsappLink && <a href={outcome.whatsappLink} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white">Send on WhatsApp</a>}<a href={outcome.mailtoLink} className="rounded-lg border border-emerald-300 px-4 py-2 text-sm font-medium text-emerald-900 dark:text-emerald-100">Email invite</a></div><button type="button" onClick={() => setOutcome(null)} className="text-xs underline">Dismiss link</button></div>}
    <div className="space-y-3">{filtered.length ? filtered.map((request) => <RequestCard key={request.id} row={request} restaurants={restaurants} onOutcome={setOutcome} />) : <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-sm text-zinc-500 dark:border-zinc-700">No {tab} requests.</p>}</div>
  </section>;
}
