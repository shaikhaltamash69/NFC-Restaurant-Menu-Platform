"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Check, Clock3, LoaderCircle, RefreshCw } from "lucide-react";
import { formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type KitchenOrder = {
  id: string; order_number: number; pickup_code: string; status: string;
  customer_name: string; customer_phone: string; notes: string; total_paise: number;
  pickup_at: string; created_at: string; accept_deadline: string | null;
  items: Array<{ name: string; variant: string | null; addons: Array<{ label?: string }>; quantity: number }>;
};
const columns = [
  { status: "paid", title: "New · needs acceptance", actions: [{ action: "accept", label: "Accept" }, { action: "reject", label: "Reject" }] },
  { status: "accepted", title: "Accepted", actions: [{ action: "preparing", label: "Start preparing" }] },
  { status: "preparing", title: "Preparing", actions: [{ action: "ready", label: "Mark ready" }] },
  { status: "ready", title: "Ready for pickup", actions: [{ action: "picked_up", label: "Mark picked up" }] },
] as const;

function time(value: string) { return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" }).format(new Date(value)); }
function age(value: string) { return Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000)); }

export function KitchenBoard({ restaurantId, restaurantName, role }: { restaurantId: string; restaurantName: string; role: string }) {
  const [orders, setOrders] = React.useState<KitchenOrder[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState("");
  const [error, setError] = React.useState("");
  const [lastUpdated, setLastUpdated] = React.useState("");

  const refresh = React.useCallback(async () => {
    try {
      const response = await fetch(`/api/orders/kitchen?restaurantId=${encodeURIComponent(restaurantId)}`, { cache: "no-store" });
      const body = await response.json() as { orders?: KitchenOrder[]; error?: string };
      if (!response.ok) throw new Error(body.error || "Orders could not be loaded.");
      setOrders(body.orders ?? []); setError(""); setLastUpdated(new Date().toISOString());
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Orders could not be loaded."); }
    finally { setLoading(false); }
  }, [restaurantId]);

  React.useEffect(() => {
    const first = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 10_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [refresh]);

  const act = async (order: KitchenOrder, action: string) => {
    const reason = action === "reject" ? window.prompt("Optional reason for rejecting this order:") : null;
    if (action === "reject" && reason === null) return;
    setBusyId(order.id); setError("");
    try {
      const response = await fetch("/api/orders/kitchen", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, orderId: order.id, action, ...(reason?.trim() ? { reason: reason.trim() } : {}) }),
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error || "The order could not be updated.");
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The order could not be updated."); }
    finally { setBusyId(""); }
  };

  const refundFailures = orders.filter((order) => order.status === "refund_failed");
  return <main className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm text-zinc-500">{restaurantName} · {role}</p><h1 className="text-2xl font-bold tracking-tight">Kitchen orders</h1><p className="mt-1 text-sm text-zinc-500">Refreshes automatically every 10 seconds.</p></div>
      <div className="flex items-center gap-2"><Button type="button" variant="secondary" onClick={() => void refresh()} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /><span className="ml-2">Refresh</span></Button><Link href="/admin/orders/settings" className="rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800">Ordering settings</Link></div>
    </header>
    {lastUpdated && <p className="mb-4 text-xs text-zinc-500">Updated {time(lastUpdated)}</p>}
    {error && <p role="alert" aria-live="polite" className="mb-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-100">{error}</p>}
    {refundFailures.length > 0 && <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><div><p className="font-semibold">{refundFailures.length} refund{refundFailures.length === 1 ? "" : "s"} need owner attention.</p><Link href="/admin/orders/settings#refund-failures" className="mt-1 inline-block text-sm underline">Review refund issues</Link></div></div>}
    {loading && orders.length === 0 ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{columns.map((column) => <div key={column.status} className="h-64 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />)}</div> : <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {columns.map((column) => {
        const columnOrders = orders.filter((order) => order.status === column.status);
        return <section key={column.status} aria-labelledby={`kitchen-${column.status}`} className="min-w-0 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/40">
          <div className="mb-3 flex items-center justify-between gap-2"><h2 id={`kitchen-${column.status}`} className="text-sm font-semibold">{column.title}</h2><span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-bold tabular-nums dark:bg-zinc-800">{columnOrders.length}</span></div>
          <div className="space-y-3">{columnOrders.map((order) => <article key={order.id} className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-start justify-between gap-2"><div><p className="text-lg font-bold">Order #{order.order_number}</p><p className="text-xs text-zinc-500">{age(order.created_at)} min ago · Pickup {time(order.pickup_at)}</p></div><span className="rounded-lg bg-emerald-100 px-2 py-1 text-sm font-black tracking-widest text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">{order.pickup_code}</span></div>
            <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800"><p className="font-semibold">{order.customer_name}</p><a className="text-sm text-blue-700 underline dark:text-blue-300" href={`tel:${encodeURIComponent(order.customer_phone)}`}>{order.customer_phone}</a><ul className="mt-2 space-y-1 text-sm">{order.items.map((item, index) => <li key={`${order.id}-${index}`}><span className="font-bold">{item.quantity}×</span> {item.name}{item.variant ? ` · ${item.variant}` : ""}{item.addons?.length ? ` · ${item.addons.map((addon) => addon.label).join(", ")}` : ""}</li>)}</ul>{order.notes && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">Note: {order.notes}</p>}</div>
            <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3 text-sm dark:border-zinc-800"><span className="inline-flex items-center gap-1 text-zinc-500"><Clock3 size={14} />{order.accept_deadline ? `Accept by ${time(order.accept_deadline)}` : "Paid"}</span><strong>{formatINR(Number(order.total_paise) / 100)}</strong></div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">{column.actions.map(({ action, label }) => <Button key={action} type="button" size="sm" variant={action === "reject" ? "secondary" : "default"} disabled={busyId === order.id} onClick={() => void act(order, action)}>{busyId === order.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : action === "picked_up" ? <Check className="h-4 w-4" /> : null}<span className="ml-1">{label}</span></Button>)}</div>
          </article>)}{columnOrders.length === 0 && <p className="rounded-xl border border-dashed p-5 text-center text-sm text-zinc-500">No orders</p>}</div>
        </section>;
      })}
    </div>}
  </main>;
}
