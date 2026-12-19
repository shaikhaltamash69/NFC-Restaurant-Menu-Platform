"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Clock3, LoaderCircle, MapPin, XCircle } from "lucide-react";
import { formatINR } from "@/lib/utils";
import { orderStatusLabel } from "@/lib/orders/order-copy";
import type { CartLanguage } from "@/lib/orders/cart-pricing";

type OrderState = {
  orderNumber: number;
  pickupCode: string;
  status: string;
  subtotalPaise: number;
  discountPaise: number;
  packagingFeePaise: number;
  totalPaise: number;
  currency: string;
  pickupAt: string;
  createdAt: string;
  restaurantName: string;
  items: Array<{ name: string; variant: string | null; addons: Array<{ label?: string }>; quantity: number; lineTotalPaise: number }>;
};

const terminalStatuses = new Set(["picked_up", "rejected", "expired", "cancelled", "refunded", "refund_failed"]);
function money(paise: number) { return formatINR(paise / 100); }
function time(value: string) { return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)); }

export function OrderTracking({ slug, token }: { slug: string; token: string }) {
  const [order, setOrder] = React.useState<OrderState | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState("");
  const [language, setLanguage] = React.useState<CartLanguage>("en");

  React.useEffect(() => {
    let timer: number | undefined;
    try {
      const preferred = window.localStorage.getItem(`tapmenu:order-language:${slug}`);
      if (preferred === "en" || preferred === "hi" || preferred === "mr") timer = window.setTimeout(() => setLanguage(preferred), 0);
    } catch { /* storage may be unavailable */ }
    return () => { if (timer !== undefined) window.clearTimeout(timer); };
  }, [slug]);

  const refresh = React.useCallback(async () => {
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(token)}`, { cache: "no-store" });
      const body = await response.json() as OrderState & { error?: string };
      if (!response.ok) throw new Error(body.error || "Order could not be found.");
      setOrder(body); setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Order status is temporarily unavailable.");
    } finally { setLoading(false); }
  }, [token]);

  React.useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    const interval = window.setInterval(() => void refresh(), 5000);
    return () => { window.clearTimeout(initial); window.clearInterval(interval); };
  }, [refresh]);

  const cancel = async () => {
    if (!window.confirm("Cancel this order? If payment was captured, a refund will be requested under the restaurant policy.")) return;
    setBusy(true); setNotice("");
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(token)}`, { method: "POST" });
      const body = await response.json() as { error?: string; status?: string; refund?: string };
      if (!response.ok) throw new Error(body.error || "This order could not be cancelled.");
      setNotice(body.refund === "pending" ? "Cancellation received. Your refund is being processed." : body.refund === "not_required" ? "Your order was cancelled." : "Cancellation received.");
      await refresh();
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : "Cancellation could not be completed."); }
    finally { setBusy(false); }
  };

  return <main className="min-h-dvh bg-[#f7f5ef] px-4 py-10 text-[#1e211d] dark:bg-[#121713] dark:text-[#f3f4ef] sm:py-16">
    <div className="mx-auto max-w-xl">
      <Link href={`/r/${encodeURIComponent(slug)}`} className="text-sm font-semibold underline underline-offset-4">Back to menu</Link>
      {loading && <div className="mt-8 flex items-center gap-2 text-sm opacity-70"><LoaderCircle className="h-4 w-4 animate-spin" />Loading your order…</div>}
      {error && !loading && <section className="mt-6 rounded-2xl border border-current/15 bg-white p-6 dark:bg-white/5"><h1 className="text-xl font-bold">Order unavailable</h1><p className="mt-2 text-sm opacity-75">{error}</p><button type="button" onClick={() => { setLoading(true); void refresh(); }} className="mt-4 min-h-10 rounded-full border border-current/20 px-4 text-sm font-semibold">Try again</button></section>}
      {order && <section aria-live="polite" className="mt-6 overflow-hidden rounded-3xl border border-current/10 bg-white shadow-sm dark:bg-white/[.04]">
        <div className="border-b border-current/10 p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-[.18em] opacity-60">{order.restaurantName}</p><div className="mt-3 flex items-start justify-between gap-4"><div><h1 className="text-2xl font-black">Order #{order.orderNumber}</h1><p className="mt-2 flex items-center gap-2 text-sm opacity-70"><Clock3 size={15} />Pickup {time(order.pickupAt)}</p></div><span className="rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100">{orderStatusLabel(order.status, language)}</span></div>
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-[#f7f5ef] p-4 dark:bg-black/20"><MapPin className="h-5 w-5 shrink-0 opacity-70" /><div><p className="text-xs opacity-65">Pickup code</p><p className="mt-0.5 text-2xl font-black tracking-[.25em]">{order.pickupCode}</p></div></div>
        </div>
        <div className="space-y-3 p-6 sm:p-8"><h2 className="font-bold">Order details</h2><ul className="space-y-3">{order.items.map((item, index) => <li key={`${item.name}-${index}`} className="flex justify-between gap-4 text-sm"><div><p className="font-medium">{item.quantity} × {item.name}</p>{(item.variant || item.addons?.length) && <p className="mt-1 text-xs opacity-65">{[item.variant, ...(item.addons ?? []).map((addon) => addon.label)].filter(Boolean).join(" · ")}</p>}</div><span className="shrink-0 tabular-nums">{money(item.lineTotalPaise)}</span></li>)}</ul>
          <div className="space-y-2 border-t border-current/10 pt-3 text-sm"><div className="flex justify-between"><span className="opacity-70">Subtotal</span><span>{money(order.subtotalPaise)}</span></div>{order.discountPaise > 0 && <div className="flex justify-between"><span className="opacity-70">Offer discount</span><span>−{money(order.discountPaise)}</span></div>}{order.packagingFeePaise > 0 && <div className="flex justify-between"><span className="opacity-70">Packaging</span><span>{money(order.packagingFeePaise)}</span></div>}<div className="flex justify-between border-t border-current/10 pt-3 text-base font-bold"><span>Total</span><span>{money(order.totalPaise)}</span></div></div>
          {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-100">{notice}</p>}
          {order.status === "refund_pending" && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">Your refund is being processed. Banks usually take 5–7 working days to show it.</p>}
          {order.status === "refund_failed" && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">The restaurant has been notified that your refund needs attention.</p>}
          {["pending_payment", "paid"].includes(order.status) && <button type="button" disabled={busy} onClick={() => void cancel()} className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-red-300 px-4 text-sm font-semibold text-red-700 disabled:opacity-50 dark:border-red-900 dark:text-red-300">{busy ? <LoaderCircle size={16} className="animate-spin" /> : <XCircle size={16} />}Cancel order</button>}
          {terminalStatuses.has(order.status) && order.status !== "refunded" && <div className="flex items-center gap-2 pt-2 text-xs opacity-65"><CheckCircle2 size={15} />This order is closed.</div>}
        </div>
      </section>}
      <p className="mt-5 text-center text-xs opacity-55">This private link gives access to your order. Don&apos;t share it with others.</p>
    </div>
  </main>;
}
