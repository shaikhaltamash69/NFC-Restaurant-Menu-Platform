"use client";

import * as React from "react";
import { ShoppingBag, Minus, Plus, Trash2, Clock3, ArrowLeft, LoaderCircle, CheckCircle2 } from "lucide-react";
import { ModalDialog } from "@/components/ui/dialog";
import { formatINR } from "@/lib/utils";
import { addOrderCartEntry, orderCartLineKey, readOrderCart, setOrderCartQuantity, writeOrderCart, type OrderCartEntry } from "@/lib/orders/cart-store";
import { getCartDisplayLines, type CartDisplayLine, type CartLanguage } from "@/lib/orders/cart-pricing";
import { ORDER_COPY } from "@/lib/orders/order-copy";
import { orderStatusLabel } from "@/lib/orders/order-copy";
import { checkoutErrorKind, getSlotPickerState, orderStatusPath, shouldRenderOrderingUi } from "@/lib/orders/checkout-flow";
import type { MenuItem, Offer } from "@/types/database";

type CartLine = CartDisplayLine & OrderCartEntry & { displayUnitPrice: number };
type OrderLineInput = OrderCartEntry;
type SlotResponse = { enabled: boolean; paused: boolean; slots: string[]; packagingFeePaise: number; reason?: string };
type OrderSummary = {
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
type RazorpayResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayOptions = {
  key: string; order_id: string; amount: number; currency: string; name: string; description: string;
  prefill: { name: string; contact: string }; notes: { order_number: string };
  theme: { color: string };
  handler: (result: RazorpayResult) => void | Promise<void>;
  modal: { ondismiss: () => void };
};
type RazorpayCheckout = { open: () => void; on: (event: "payment.failed", handler: (response: { error?: { description?: string } }) => void) => void };
declare global { interface Window { Razorpay?: new (options: RazorpayOptions) => RazorpayCheckout } }

type OrderingContextValue = {
  enabled: boolean;
  addLine: (line: Omit<OrderCartEntry, "qty">) => void;
};
const OrderingContext = React.createContext<OrderingContextValue | null>(null);
export function useOrdering() { return React.useContext(OrderingContext); }

let checkoutScriptPromise: Promise<void> | null = null;
async function loadCheckout(): Promise<void> {
  if (window.Razorpay) return;
  checkoutScriptPromise ??= new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout="true"]');
    const script = existing ?? document.createElement("script");
    const onLoad = () => resolve();
    const onError = () => reject(new Error("Payment checkout could not be loaded. Check your connection and try again."));
    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    if (!existing) {
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.dataset.razorpayCheckout = "true";
      document.head.appendChild(script);
    }
  });
  try {
    await checkoutScriptPromise;
    if (!window.Razorpay) throw new Error("Payment checkout is unavailable. Please try again.");
  } catch (error) {
    checkoutScriptPromise = null;
    throw error;
  }
}

function displayPrice(paise: number) { return formatINR(paise / 100); }
function slotLabel(value: string) {
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

export function OrderingExperience({ slug, restaurantName, menuItems, offers, children, disabled = false }: {
  slug: string; restaurantName: string; menuItems: MenuItem[]; offers: Offer[]; children: React.ReactNode; disabled?: boolean;
}) {
  const [availability, setAvailability] = React.useState<SlotResponse | null>(null);
  const [cart, setCart] = React.useState<CartLine[]>([]);
  const [cartReady, setCartReady] = React.useState(false);
  const [language, setLanguage] = React.useState<CartLanguage>("en");
  const [open, setOpen] = React.useState(false);
  const [checkoutStep, setCheckoutStep] = React.useState<"cart" | "details" | "status">("cart");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [customerName, setCustomerName] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [pickupAt, setPickupAt] = React.useState("");
  const [policyAccepted, setPolicyAccepted] = React.useState(false);
  const [orderToken, setOrderToken] = React.useState("");
  const [orderStatus, setOrderStatus] = React.useState<OrderSummary | null>(null);
  const [orderMessage, setOrderMessage] = React.useState("");
  const [recentOrder, setRecentOrder] = React.useState<{ token: string; orderNumber: number; savedAt: number } | null>(null);
  const copy = ORDER_COPY[language];

  React.useEffect(() => {
    if (disabled) return;
    let hydrateTimer: number | undefined;
    try {
      const savedLanguage = window.localStorage.getItem(`tapmenu:order-language:${slug}`);
      const preferredLanguage = savedLanguage === "en" || savedLanguage === "hi" || savedLanguage === "mr" ? savedLanguage : "en";
      const entries = readOrderCart(window.localStorage, slug);
      const lines = getCartDisplayLines(entries, menuItems, offers, preferredLanguage);
      const restoredCart = lines.map((line, index) => ({ ...line, ...entries[index], displayUnitPrice: line.unitPricePaise ?? 0 }));
      const recent = window.sessionStorage.getItem(`tapmenu:recent-order:${slug}`);
      let restoredOrder: { token: string; orderNumber: number; savedAt: number } | null = null;
      if (recent) {
        const parsed = JSON.parse(recent) as { token?: unknown; orderNumber?: unknown; savedAt?: unknown };
        if (typeof parsed.token === "string" && /^[A-Za-z0-9_-]{32,100}$/.test(parsed.token) && Number.isSafeInteger(parsed.orderNumber) && typeof parsed.savedAt === "number" && Date.now() - parsed.savedAt < 12 * 60 * 60 * 1000) {
          restoredOrder = { token: parsed.token, orderNumber: parsed.orderNumber as number, savedAt: parsed.savedAt };
        } else window.sessionStorage.removeItem(`tapmenu:recent-order:${slug}`);
      }
      hydrateTimer = window.setTimeout(() => {
        setLanguage(preferredLanguage);
        setCart(restoredCart);
        setRecentOrder(restoredOrder);
        setCartReady(true);
      }, 0);
    } catch {
      hydrateTimer = window.setTimeout(() => { setCart([]); setRecentOrder(null); setCartReady(true); }, 0);
    }
    return () => { if (hydrateTimer !== undefined) window.clearTimeout(hydrateTimer); };
  }, [disabled, slug, menuItems, offers]);

  React.useEffect(() => {
    if (disabled || !cartReady) return;
    try { writeOrderCart(window.localStorage, slug, cart.map(({ itemId, variantId, addonIds, qty }) => ({ itemId, ...(variantId ? { variantId } : {}), addonIds, qty }))); } catch { /* storage may be unavailable */ }
  }, [cart, cartReady, disabled, slug]);

  React.useEffect(() => { if (!disabled) { try { window.localStorage.setItem(`tapmenu:order-language:${slug}`, language); } catch { /* storage may be unavailable */ } } }, [disabled, language, slug]);

  const refreshSlots = React.useCallback(async () => {
    const response = await fetch(`/api/orders?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
    const result = await response.json() as SlotResponse & { error?: string };
    if (!response.ok) throw new Error(result.error || "Pickup times could not be loaded.");
    setAvailability(result);
    if (pickupAt && !result.slots.includes(pickupAt)) { setPickupAt(""); setError("That pickup slot is no longer available. Choose another time."); }
    return result;
  }, [slug, pickupAt]);

  React.useEffect(() => {
    if (disabled) return;
    let live = true;
    fetch(`/api/orders?slug=${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then(async (response) => {
        const value = await response.json() as SlotResponse;
        if (live) setAvailability(value);
      })
      .catch(() => { if (live) setAvailability({ enabled: false, paused: false, slots: [], packagingFeePaise: 0 }); });
    return () => { live = false; };
  }, [disabled, slug]);

  React.useEffect(() => {
    if (!orderToken) return;
    let live = true;
    const update = async () => {
      try {
        const response = await fetch(`/api/orders/${encodeURIComponent(orderToken)}`, { cache: "no-store" });
        if (!response.ok) return;
        const value = await response.json() as OrderSummary;
        if (live) setOrderStatus(value);
      } catch { /* retry on the next poll */ }
    };
    void update();
    const timer = window.setInterval(() => void update(), 5000);
    return () => { live = false; window.clearInterval(timer); };
  }, [orderToken]);

  const addLine = React.useCallback((input: Omit<CartLine, "key" | "qty" | "name" | "variantLabel" | "addonLabels" | "unitPricePaise" | "lineTotalPaise" | "unavailable" | "displayUnitPrice">) => {
    setCart((current) => {
      const key = orderCartLineKey(input);
      const existing = current.find((line) => line.key === key);
      if (existing) return current.map((line) => line.key === key ? { ...line, qty: Math.min(20, line.qty + 1) } : line);
      if (current.length >= 30) return current;
      const entry = addOrderCartEntry([], input)[0];
      if (!entry) return current;
      const display = getCartDisplayLines([entry], menuItems, offers, language)[0];
      return [...current, { ...display, ...entry, displayUnitPrice: display.unitPricePaise ?? 0 }];
    });
    setError("");
  }, [language, menuItems, offers]);

  const setQuantity = (key: string, qty: number) => setCart((current) => setOrderCartQuantity(current, key, qty).map((entry) => {
    const display = getCartDisplayLines([entry], menuItems, offers, language)[0];
    return { ...display, ...entry, displayUnitPrice: display.unitPricePaise ?? 0 };
  }));
  const count = cart.reduce((sum, line) => sum + line.qty, 0);
  const estimate = cart.reduce((sum, line) => sum + (line.lineTotalPaise ?? 0), 0) + (availability?.packagingFeePaise ?? 0);
  const slotState = getSlotPickerState({ enabled: availability?.enabled === true, paused: availability?.paused === true, slots: availability?.slots ?? [], selectedSlot: pickupAt });

  const beginCheckout = async () => {
    setError("");
    setBusy(true);
    try {
      await loadCheckout();
      const slots = await refreshSlots();
      if (!slots.enabled) throw new Error("Online ordering is not available for this restaurant yet.");
      if (slots.paused) throw new Error(copy.paused);
      if (!slots.slots.length) throw new Error(copy.orderingClosed);
      setCheckoutStep("details");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Checkout could not be started.");
    } finally { setBusy(false); }
  };

  const placeOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!policyAccepted || !pickupAt) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, customerName, customerPhone, notes, pickupAt, lines: cart.map((line): OrderLineInput => ({ itemId: line.itemId, ...(line.variantId ? { variantId: line.variantId } : {}), addonIds: line.addonIds, qty: line.qty })) }),
      });
      const result = await response.json() as { error?: string; token?: string; orderNumber?: number; pickupCode?: string; totalPaise?: number; razorpay?: { keyId: string; orderId: string; amount: number; currency: string } };
      if (!response.ok || !result.token || !result.razorpay) {
        const kind = checkoutErrorKind(response.status, result.error);
        throw new Error(kind === "rate_limit" ? copy.rateLimit : kind === "max_unpaid" ? copy.maxUnpaid : kind === "slot_unavailable" ? copy.slotUnavailable : result.error || "Your order could not be started.");
      }
      setOrderToken(result.token);
      const currentRecent = { token: result.token, orderNumber: result.orderNumber ?? 0, savedAt: Date.now() };
      setRecentOrder(currentRecent);
      try { window.sessionStorage.setItem(`tapmenu:recent-order:${slug}`, JSON.stringify(currentRecent)); } catch { /* session storage may be unavailable */ }
      setOrderMessage("");
      const Checkout = window.Razorpay;
      if (!Checkout) throw new Error("Payment checkout is unavailable. Your reservation will expire automatically if you do not complete payment.");
      const checkout = new Checkout({
        key: result.razorpay.keyId, order_id: result.razorpay.orderId, amount: result.razorpay.amount,
        currency: result.razorpay.currency, name: restaurantName, description: `Order #${result.orderNumber}`,
        prefill: { name: customerName, contact: customerPhone }, notes: { order_number: String(result.orderNumber) },
        theme: { color: "#f4b42a" },
        handler: async (payment) => {
          setBusy(true);
          try {
            const verified = await fetch(`/api/orders/${encodeURIComponent(result.token!)}/verify`, {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orderId: payment.razorpay_order_id, paymentId: payment.razorpay_payment_id, signature: payment.razorpay_signature }),
            });
            if (!verified.ok) { /* Server status remains the sole source of truth. */ }
            setCart([]);
            window.location.assign(orderStatusPath(slug, result.token!));
          } catch (cause) {
            setOrderMessage(cause instanceof Error ? cause.message : "Payment is being confirmed.");
            window.location.assign(orderStatusPath(slug, result.token!));
          } finally { setBusy(false); }
        },
        modal: { ondismiss: () => { setOrderMessage(copy.checkoutClosed); window.location.assign(orderStatusPath(slug, result.token!)); } },
      });
      checkout.on("payment.failed", () => { setOrderMessage(copy.paymentFailed); });
      checkout.open();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Your order could not be started.";
      const kind = checkoutErrorKind(0, message);
      setError(kind === "slot_unavailable" ? "That pickup time was just taken. Choose another slot." : kind === "max_unpaid" ? "You already have two unpaid orders. Check your order status before trying again." : message);
    } finally { setBusy(false); }
  };

  const resetOrder = () => {
    setOpen(false); setCheckoutStep("cart"); setOrderToken(""); setOrderStatus(null); setOrderMessage("");
    setPickupAt(""); setPolicyAccepted(false); setError("");
  };

  const active = !disabled && availability?.enabled === true;
  const renderOrdering = shouldRenderOrderingUi({ disabled, enabled: active });
  return <OrderingContext.Provider value={{ enabled: active && !availability?.paused, addLine }}>
    {children}
    {renderOrdering && recentOrder && <a href={orderStatusPath(slug, recentOrder.token)} className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 rounded-full border border-current/15 bg-white px-4 py-2 text-sm font-semibold shadow-lg dark:bg-zinc-900" aria-live="polite">{copy.orderBanner}: #{recentOrder.orderNumber}</a>}
    {renderOrdering && <button type="button" onClick={() => { setOpen(true); setCheckoutStep(orderToken ? "status" : "cart"); }} aria-label={`Open cart, ${count} items`} className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-40 inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--menu-brand,#17213f)] px-4 text-sm font-bold text-white shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current">
      <ShoppingBag size={18} aria-hidden="true" /><span>Cart</span><span className="rounded-full bg-white/20 px-2 py-0.5 tabular-nums">{count}</span>
    </button>}
    {renderOrdering && <ModalDialog open={open} onClose={() => setOpen(false)} title={checkoutStep === "cart" ? copy.cart : checkoutStep === "details" ? copy.checkoutTitle : copy.statusTitle} variant="sheet" className="max-w-2xl">
      <label className="mb-4 flex items-center justify-end gap-2 text-xs">{copy.language}<select value={language} onChange={(event) => setLanguage(event.target.value as CartLanguage)} className="rounded-lg border bg-transparent px-2 py-1"><option value="en">English</option><option value="hi">हिन्दी</option><option value="mr">मराठी</option></select></label>
      {checkoutStep === "cart" && <div className="space-y-4">
        {cart.length === 0 ? <div className="py-8 text-center"><ShoppingBag className="mx-auto mb-3 h-8 w-8 opacity-50" /><p className="font-semibold">{copy.emptyCart}</p><p className="mt-1 text-sm opacity-70">{copy.emptyCartHelp}</p></div> : <>
          <ul className="divide-y divide-current/10">{cart.map((line) => <li key={line.key} className="flex gap-3 py-4"><div className="min-w-0 flex-1"><p className="font-semibold">{line.name}</p>{(line.variantLabel || line.addonLabels.length > 0) && <p className="mt-1 text-xs opacity-70">{[line.variantLabel, ...line.addonLabels].filter(Boolean).join(" · ")}</p>}<p className="mt-2 text-sm font-semibold">{displayPrice(line.lineTotalPaise ?? 0)}</p></div><div className="flex h-9 shrink-0 items-center gap-2 rounded-full border px-2"><button type="button" aria-label={`Remove one ${line.name}`} onClick={() => setQuantity(line.key, line.qty - 1)} className="grid h-7 w-7 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"><Minus size={14} /></button><span className="min-w-4 text-center text-sm tabular-nums">{line.qty}</span><button type="button" aria-label={`Add one ${line.name}`} onClick={() => setQuantity(line.key, line.qty + 1)} className="grid h-7 w-7 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"><Plus size={14} /></button><button type="button" aria-label={`Remove ${line.name} from cart`} onClick={() => setQuantity(line.key, 0)} className="ml-1 grid h-7 w-7 place-items-center rounded-full text-red-600 hover:bg-red-50"><Trash2 size={14} /></button></div></li>)}</ul>
          {(availability?.packagingFeePaise ?? 0) > 0 && <div className="flex justify-between border-t border-current/10 pt-3 text-sm"><span>{copy.packaging}</span><span>{displayPrice(availability!.packagingFeePaise)}</span></div>}
          <div className="flex items-center justify-between border-t border-current/10 pt-4"><span className="text-sm opacity-75">{copy.estimatedTotal}</span><span className="text-lg font-bold">{displayPrice(estimate)}</span></div><p className="text-xs opacity-65">Final prices and active offers are confirmed by the restaurant menu at checkout.</p>
          {cart.some((line) => line.unavailable) && <p role="alert" aria-live="polite" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{copy.unavailable}</p>}
          {error && <p role="alert" aria-live="polite" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{error}</p>}
          <button type="button" disabled={busy || !availability?.enabled || availability.paused || cart.some((line) => line.unavailable)} onClick={() => void beginCheckout()} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--menu-brand,#17213f)] px-5 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? <LoaderCircle size={18} className="animate-spin" /> : null}{availability?.paused ? copy.paused : copy.checkout}</button>
        </>}
      </div>}
      {checkoutStep === "details" && <form onSubmit={placeOrder} className="space-y-4">
        <button type="button" onClick={() => { setCheckoutStep("cart"); setError(""); }} className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold opacity-75"><ArrowLeft size={16} /> Back to cart</button>
        <label className="block text-sm font-semibold">{copy.yourName}<input required autoComplete="name" maxLength={80} value={customerName} onChange={(event) => setCustomerName(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-transparent px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-zinc-700" /></label>
        <label className="block text-sm font-semibold">{copy.mobile}<input required autoComplete="tel" inputMode="tel" pattern="[+0-9 ()-]{10,20}" maxLength={20} value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-transparent px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-zinc-700" /><span className="mt-1 block text-xs font-normal opacity-65">{copy.phoneHelp}</span></label>
        <label className="block text-sm font-semibold">{copy.note} <span className="font-normal opacity-60">({copy.optional})</span><textarea maxLength={300} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={copy.notePlaceholder} className="mt-1 w-full resize-y rounded-xl border border-zinc-300 bg-transparent px-3 py-2 font-normal outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-zinc-700" /></label>
        <label className="block text-sm font-semibold">{copy.pickupTime}<select required value={pickupAt} onFocus={() => { void refreshSlots().catch((cause) => setError(cause instanceof Error ? cause.message : "Pickup times unavailable.")); }} onChange={(event) => setPickupAt(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 font-normal text-zinc-900 outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"><option value="">{copy.chooseSlot}</option>{(availability?.slots ?? []).map((slot) => <option key={slot} value={slot}>{slotLabel(slot)}</option>)}</select></label>
        {slotState === "paused" && <p role="status" aria-live="polite" className="text-sm text-amber-700">{copy.paused}</p>}
        {slotState === "closed" && <p role="status" aria-live="polite" className="text-sm opacity-70">{copy.orderingClosed}</p>}
        {slotState === "slot_taken" && <p role="alert" aria-live="polite" className="text-sm text-red-700">{copy.slotTaken}</p>}
        <label className="flex items-start gap-2 rounded-xl border border-current/10 p-3 text-sm"><input type="checkbox" checked={policyAccepted} onChange={(event) => setPolicyAccepted(event.target.checked)} className="mt-0.5 h-4 w-4 accent-amber-500" /><span>{copy.policyAgree} <a href={`/r/${encodeURIComponent(slug)}/policy`} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2">{copy.policyLink}</a>.</span></label>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{error}</p>}
        {availability && availability.packagingFeePaise > 0 && <div className="flex justify-between border-t border-current/10 pt-3 text-sm"><span>{copy.packaging}</span><span>{displayPrice(availability.packagingFeePaise)}</span></div>}
        <div className="flex items-center justify-between border-t border-current/10 pt-4 text-sm"><span className="opacity-70">{copy.estimatedTotal}</span><span className="text-lg font-bold">{displayPrice(estimate)}</span></div>
        <p className="flex items-center gap-2 text-xs opacity-70"><Clock3 size={14} />{copy.paymentWait}</p>
        <button type="submit" disabled={busy || !pickupAt || !policyAccepted || cart.length === 0 || cart.some((line) => line.unavailable)} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--menu-brand,#17213f)] px-5 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? <LoaderCircle size={18} className="animate-spin" /> : null}{copy.paySecurely}</button>
      </form>}
      {checkoutStep === "status" && <div className="space-y-4" aria-live="polite">
        <div className="rounded-2xl border border-current/10 p-4 text-center"><CheckCircle2 className="mx-auto mb-2 h-9 w-9 text-emerald-600" /><p className="font-semibold">{orderStatus?.status === "paid" ? copy.paymentConfirmed : orderStatus?.status === "accepted" || orderStatus?.status === "preparing" || orderStatus?.status === "ready" ? copy.orderPreparing : orderStatus?.status === "rejected" || orderStatus?.status === "refund_pending" || orderStatus?.status === "refunded" || orderStatus?.status === "refund_failed" ? copy.orderAttention : copy.checkingOrder}</p><p className="mt-1 text-sm opacity-70">{orderMessage || copy.processing}</p></div>
        {orderStatus && <div className="space-y-3 rounded-2xl bg-black/[.03] p-4 dark:bg-white/[.04]"><div className="flex justify-between gap-3"><span>{copy.orderBanner}</span><strong>#{orderStatus.orderNumber}</strong></div><div className="flex justify-between gap-3"><span>{copy.pickupCode}</span><strong className="tracking-[.2em]">{orderStatus.pickupCode}</strong></div><div className="flex justify-between gap-3"><span>{copy.pickupTime}</span><strong className="text-right">{slotLabel(orderStatus.pickupAt)}</strong></div><div className="flex justify-between gap-3 border-t border-current/10 pt-3"><span>{copy.orderStatus}</span><strong>{orderStatusLabel(orderStatus.status, language)}</strong></div><div className="flex justify-between gap-3"><span>{copy.total}</span><strong>{displayPrice(orderStatus.totalPaise)}</strong></div></div>}
        {orderToken && <p className="text-center text-xs opacity-70">Keep this private link to check your order later: <a href={`/r/${encodeURIComponent(slug)}/order/${encodeURIComponent(orderToken)}`} className="font-semibold underline underline-offset-2">View order status</a></p>}
        <button type="button" onClick={resetOrder} className="min-h-11 w-full rounded-full border border-current/20 px-4 text-sm font-semibold">{copy.close}</button>
      </div>}
    </ModalDialog>}
  </OrderingContext.Provider>;
}
