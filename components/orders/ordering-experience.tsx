"use client";

import * as React from "react";
import { ShoppingBag, Minus, Plus, Trash2, Clock3, ArrowLeft, LoaderCircle, CheckCircle2 } from "lucide-react";
import { ModalDialog } from "@/components/ui/dialog";
import { formatINR } from "@/lib/utils";

type CartLine = {
  key: string;
  itemId: string;
  name: string;
  variantId?: string;
  variantLabel?: string;
  addonIds: string[];
  addonLabels: string[];
  qty: number;
  displayUnitPrice: number;
};
type OrderLineInput = Pick<CartLine, "itemId" | "variantId" | "addonIds" | "qty">;
type SlotResponse = { enabled: boolean; paused: boolean; slots: string[]; reason?: string };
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
declare global { interface Window { Razorpay?: new (options: RazorpayOptions) => { open: () => void } } }

type OrderingContextValue = {
  enabled: boolean;
  addLine: (line: Omit<CartLine, "key" | "qty">) => void;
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

export function OrderingExperience({ slug, restaurantName, children, disabled = false }: {
  slug: string; restaurantName: string; children: React.ReactNode; disabled?: boolean;
}) {
  const [availability, setAvailability] = React.useState<SlotResponse | null>(null);
  const [cart, setCart] = React.useState<CartLine[]>([]);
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

  const refreshSlots = React.useCallback(async () => {
    const response = await fetch(`/api/orders?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
    const result = await response.json() as SlotResponse & { error?: string };
    if (!response.ok) throw new Error(result.error || "Pickup times could not be loaded.");
    setAvailability(result);
    if (pickupAt && !result.slots.includes(pickupAt)) setPickupAt("");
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
      .catch(() => { if (live) setAvailability({ enabled: false, paused: false, slots: [] }); });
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

  const addLine = React.useCallback((input: Omit<CartLine, "key" | "qty">) => {
    setCart((current) => {
      const key = [input.itemId, input.variantId ?? "", [...input.addonIds].sort().join(",")].join(":");
      const existing = current.find((line) => line.key === key);
      if (existing) return current.map((line) => line.key === key ? { ...line, qty: Math.min(20, line.qty + 1) } : line);
      return [...current, { ...input, key, qty: 1 }];
    });
    setError("");
  }, []);

  const setQuantity = (key: string, qty: number) => setCart((current) => qty < 1 ? current.filter((line) => line.key !== key) : current.map((line) => line.key === key ? { ...line, qty: Math.min(20, qty) } : line));
  const count = cart.reduce((sum, line) => sum + line.qty, 0);
  const estimate = cart.reduce((sum, line) => sum + line.displayUnitPrice * line.qty, 0);

  const beginCheckout = async () => {
    setError("");
    setBusy(true);
    try {
      await loadCheckout();
      const slots = await refreshSlots();
      if (!slots.enabled) throw new Error("Online ordering is not available for this restaurant yet.");
      if (slots.paused) throw new Error("Ordering is paused. Please try again later.");
      if (!slots.slots.length) throw new Error("There are no pickup slots available right now.");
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
      if (!response.ok || !result.token || !result.razorpay) throw new Error(result.error || "Your order could not be started.");
      setOrderToken(result.token);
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
            const state = await verified.json() as { status?: string; error?: string };
            if (!verified.ok) throw new Error(state.error || "Payment was received, but confirmation is still processing.");
            setOrderMessage(state.status === "paid" ? "Payment confirmed. The restaurant will review your order." : "Payment is being confirmed. Keep this page open for the latest order status.");
            setCart([]); setCheckoutStep("status");
          } catch (cause) {
            setOrderMessage(cause instanceof Error ? cause.message : "Payment is being confirmed.");
            setCheckoutStep("status");
          } finally { setBusy(false); }
        },
        modal: { ondismiss: () => setOrderMessage("Checkout closed. If you completed payment, your order status will update here. Otherwise the unpaid reservation expires automatically.") },
      });
      checkout.open();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your order could not be started.");
    } finally { setBusy(false); }
  };

  const resetOrder = () => {
    setOpen(false); setCheckoutStep("cart"); setOrderToken(""); setOrderStatus(null); setOrderMessage("");
    setPickupAt(""); setPolicyAccepted(false); setError("");
  };

  const active = !disabled && availability?.enabled === true;
  return <OrderingContext.Provider value={{ enabled: active && !availability?.paused, addLine }}>
    {children}
    {active && !disabled && <button type="button" onClick={() => { setOpen(true); setCheckoutStep(orderToken ? "status" : "cart"); }} aria-label={`Open cart, ${count} items`} className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-40 inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--menu-brand,#17213f)] px-4 text-sm font-bold text-white shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current">
      <ShoppingBag size={18} aria-hidden="true" /><span>Cart</span><span className="rounded-full bg-white/20 px-2 py-0.5 tabular-nums">{count}</span>
    </button>}
    <ModalDialog open={open} onClose={() => setOpen(false)} title={checkoutStep === "cart" ? "Your order" : checkoutStep === "details" ? "Pickup and payment" : "Order status"} variant="sheet" className="max-w-2xl">
      {checkoutStep === "cart" && <div className="space-y-4">
        {cart.length === 0 ? <div className="py-8 text-center"><ShoppingBag className="mx-auto mb-3 h-8 w-8 opacity-50" /><p className="font-semibold">Your cart is empty</p><p className="mt-1 text-sm opacity-70">Choose a dish from the menu to get started.</p></div> : <>
          <ul className="divide-y divide-current/10">{cart.map((line) => <li key={line.key} className="flex gap-3 py-4"><div className="min-w-0 flex-1"><p className="font-semibold">{line.name}</p>{(line.variantLabel || line.addonLabels.length > 0) && <p className="mt-1 text-xs opacity-70">{[line.variantLabel, ...line.addonLabels].filter(Boolean).join(" · ")}</p>}<p className="mt-2 text-sm font-semibold">{displayPrice(line.displayUnitPrice * line.qty)}</p></div><div className="flex h-9 shrink-0 items-center gap-2 rounded-full border px-2"><button type="button" aria-label={`Remove one ${line.name}`} onClick={() => setQuantity(line.key, line.qty - 1)} className="grid h-7 w-7 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"><Minus size={14} /></button><span className="min-w-4 text-center text-sm tabular-nums">{line.qty}</span><button type="button" aria-label={`Add one ${line.name}`} onClick={() => setQuantity(line.key, line.qty + 1)} className="grid h-7 w-7 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"><Plus size={14} /></button><button type="button" aria-label={`Remove ${line.name} from cart`} onClick={() => setQuantity(line.key, 0)} className="ml-1 grid h-7 w-7 place-items-center rounded-full text-red-600 hover:bg-red-50"><Trash2 size={14} /></button></div></li>)}</ul>
          <div className="flex items-center justify-between border-t border-current/10 pt-4"><span className="text-sm opacity-75">Estimated total</span><span className="text-lg font-bold">{displayPrice(estimate)}</span></div><p className="text-xs opacity-65">Final prices, active offers and any packaging charge are confirmed by the restaurant menu at checkout.</p>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{error}</p>}
          <button type="button" disabled={busy || !availability?.enabled || availability.paused} onClick={() => void beginCheckout()} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--menu-brand,#17213f)] px-5 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? <LoaderCircle size={18} className="animate-spin" /> : null}{availability?.paused ? "Ordering paused" : "Continue to pickup"}</button>
        </>}
      </div>}
      {checkoutStep === "details" && <form onSubmit={placeOrder} className="space-y-4">
        <button type="button" onClick={() => { setCheckoutStep("cart"); setError(""); }} className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold opacity-75"><ArrowLeft size={16} /> Back to cart</button>
        <label className="block text-sm font-semibold">Your name<input required autoComplete="name" maxLength={80} value={customerName} onChange={(event) => setCustomerName(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-transparent px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-zinc-700" /></label>
        <label className="block text-sm font-semibold">Mobile number<input required autoComplete="tel" inputMode="tel" pattern="[+0-9 ()-]{10,20}" maxLength={20} value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-transparent px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-zinc-700" /><span className="mt-1 block text-xs font-normal opacity-65">Used for your order updates and pickup.</span></label>
        <label className="block text-sm font-semibold">Order note <span className="font-normal opacity-60">(optional)</span><textarea maxLength={300} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Any helpful instructions for the restaurant?" className="mt-1 w-full resize-y rounded-xl border border-zinc-300 bg-transparent px-3 py-2 font-normal outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-zinc-700" /></label>
        <label className="block text-sm font-semibold">Pickup time<select required value={pickupAt} onFocus={() => { void refreshSlots().catch((cause) => setError(cause instanceof Error ? cause.message : "Pickup times unavailable.")); }} onChange={(event) => setPickupAt(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 font-normal text-zinc-900 outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"><option value="">Choose a pickup slot</option>{(availability?.slots ?? []).map((slot) => <option key={slot} value={slot}>{slotLabel(slot)}</option>)}</select></label>
        <label className="flex items-start gap-2 rounded-xl border border-current/10 p-3 text-sm"><input type="checkbox" checked={policyAccepted} onChange={(event) => setPolicyAccepted(event.target.checked)} className="mt-0.5 h-4 w-4 accent-amber-500" /><span>I agree to the restaurant&apos;s <a href={`/r/${encodeURIComponent(slug)}/policy`} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2">cancellation and refund policy</a>.</span></label>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{error}</p>}
        <div className="flex items-center justify-between border-t border-current/10 pt-4 text-sm"><span className="opacity-70">Estimated total</span><span className="text-lg font-bold">{displayPrice(estimate)}</span></div>
        <p className="flex items-center gap-2 text-xs opacity-70"><Clock3 size={14} />Payment must be completed before the reservation expires.</p>
        <button type="submit" disabled={busy || !pickupAt || !policyAccepted || cart.length === 0} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--menu-brand,#17213f)] px-5 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? <LoaderCircle size={18} className="animate-spin" /> : null}Pay securely</button>
      </form>}
      {checkoutStep === "status" && <div className="space-y-4">
        <div className="rounded-2xl border border-current/10 p-4 text-center"><CheckCircle2 className="mx-auto mb-2 h-9 w-9 text-emerald-600" /><p className="font-semibold">{orderStatus?.status === "paid" ? "Payment confirmed" : orderStatus?.status === "accepted" || orderStatus?.status === "preparing" || orderStatus?.status === "ready" ? "Your order is being prepared" : orderStatus?.status === "rejected" || orderStatus?.status === "refund_pending" || orderStatus?.status === "refunded" || orderStatus?.status === "refund_failed" ? "Order needs attention" : "Checking your order"}</p><p className="mt-1 text-sm opacity-70">{orderMessage || "This page refreshes the order status automatically."}</p></div>
        {orderStatus && <div className="space-y-3 rounded-2xl bg-black/[.03] p-4 dark:bg-white/[.04]"><div className="flex justify-between gap-3"><span>Order</span><strong>#{orderStatus.orderNumber}</strong></div><div className="flex justify-between gap-3"><span>Pickup code</span><strong className="tracking-[.2em]">{orderStatus.pickupCode}</strong></div><div className="flex justify-between gap-3"><span>Pickup time</span><strong className="text-right">{slotLabel(orderStatus.pickupAt)}</strong></div><div className="flex justify-between gap-3 border-t border-current/10 pt-3"><span>Status</span><strong className="capitalize">{orderStatus.status.replaceAll("_", " ")}</strong></div><div className="flex justify-between gap-3"><span>Total</span><strong>{displayPrice(orderStatus.totalPaise)}</strong></div></div>}
        {orderToken && <p className="text-center text-xs opacity-70">Keep this private link to check your order later: <a href={`/r/${encodeURIComponent(slug)}/order/${encodeURIComponent(orderToken)}`} className="font-semibold underline underline-offset-2">View order status</a></p>}
        <button type="button" onClick={resetOrder} className="min-h-11 w-full rounded-full border border-current/20 px-4 text-sm font-semibold">Close</button>
      </div>}
    </ModalDialog>
  </OrderingContext.Provider>;
}
