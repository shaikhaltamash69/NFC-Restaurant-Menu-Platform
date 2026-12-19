"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, LoaderCircle, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RefundFailurePanel, type RefundFailure } from "@/components/orders/refund-failure-panel";

type SettingsForm = {
  orderingEnabled: boolean; orderingPaused: boolean; acceptMinutes: number; pendingMinutes: number;
  prepMinutes: number; slotMinutes: number; slotCapacity: number; openTime: string; closeTime: string;
  policy: string; packagingFeePaise: number;
};
const initial: SettingsForm = {
  orderingEnabled: false, orderingPaused: false, acceptMinutes: 5, pendingMinutes: 10,
  prepMinutes: 10, slotMinutes: 10, slotCapacity: 6, openTime: "09:00", closeTime: "22:00",
  policy: "Free cancellation before the restaurant accepts your order. Cancellations after acceptance are not refundable. If the restaurant rejects your order or does not accept it within the stated acceptance window, the payment will be refunded automatically. Refunds usually take 5 to 7 working days to appear in the original payment account.",
  packagingFeePaise: 0,
};
type SettingsResponse = Record<string, unknown> & { credentials_configured?: boolean; paymentSetupHelp?: string; webhookEvents?: string[]; refund_failures?: RefundFailure[]; error?: string };

const fields: Array<{ key: "acceptMinutes" | "pendingMinutes" | "prepMinutes" | "slotMinutes" | "slotCapacity"; label: string; min: number; max: number; suffix: string }> = [
  { key: "acceptMinutes", label: "Acceptance window", min: 1, max: 60, suffix: "minutes" },
  { key: "pendingMinutes", label: "Payment reservation expires", min: 1, max: 60, suffix: "minutes" },
  { key: "prepMinutes", label: "Preparation time", min: 0, max: 240, suffix: "minutes" },
  { key: "slotMinutes", label: "Pickup slot interval", min: 5, max: 60, suffix: "minutes" },
  { key: "slotCapacity", label: "Orders per pickup slot", min: 1, max: 100, suffix: "orders" },
];

export function OrderingSettings({ restaurantId, restaurantName }: { restaurantId: string; restaurantName: string }) {
  const [form, setForm] = React.useState(initial);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [credentialsSaved, setCredentialsSaved] = React.useState(false);
  const [credentialsConfigured, setCredentialsConfigured] = React.useState(false);
  const [credentialFields, setCredentialFields] = React.useState({ keyId: "", keySecret: "", webhookSecret: "" });
  const [refundFailures, setRefundFailures] = React.useState<RefundFailure[]>([]);
  const [help, setHelp] = React.useState("");
  const [webhookEvents, setWebhookEvents] = React.useState<string[]>([]);
  const [error, setError] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      const response = await fetch(`/api/orders/settings?restaurantId=${encodeURIComponent(restaurantId)}`, { cache: "no-store" });
      const data = await response.json() as SettingsResponse;
      if (!response.ok) throw new Error(data.error || "Settings could not be loaded.");
      setForm({
        orderingEnabled: data.ordering_enabled === true, orderingPaused: data.ordering_paused === true,
        acceptMinutes: Number(data.ordering_accept_minutes ?? 5), pendingMinutes: Number(data.ordering_pending_minutes ?? 10),
        prepMinutes: Number(data.ordering_prep_minutes ?? 10), slotMinutes: Number(data.ordering_slot_minutes ?? 10),
        slotCapacity: Number(data.ordering_slot_capacity ?? 6), openTime: String(data.ordering_open_time ?? "09:00").slice(0, 5),
        closeTime: String(data.ordering_close_time ?? "22:00").slice(0, 5), policy: String(data.ordering_policy ?? initial.policy),
        packagingFeePaise: Number(data.ordering_packaging_fee_paise ?? 0),
      });
      setCredentialsConfigured(data.credentials_configured === true);
      setRefundFailures(data.refund_failures ?? []); setHelp(data.paymentSetupHelp ?? ""); setWebhookEvents(data.webhookEvents ?? []); setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Settings could not be loaded."); }
    finally { setLoading(false); }
  }, [restaurantId]);

  React.useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);

  const saveSettings = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setSaved(false); setError("");
    try {
      const response = await fetch("/api/orders/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ restaurantId, ...form }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Settings could not be saved.");
      setSaved(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Settings could not be saved."); }
    finally { setSaving(false); }
  };

  const saveCredentials = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setSaved(false); setError("");
    try {
      const response = await fetch("/api/orders/settings/credentials", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ restaurantId, ...credentialFields }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Payment credentials could not be saved.");
      setCredentialFields({ keyId: "", keySecret: "", webhookSecret: "" });
      setCredentialsConfigured(true); setCredentialsSaved(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Payment credentials could not be saved."); }
    finally { setSaving(false); }
  };

  const setNumber = (key: keyof SettingsForm, value: string) => setForm((current) => ({ ...current, [key]: Number(value) }));
  if (loading) return <main className="mx-auto max-w-4xl p-6"><div className="h-80 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" /></main>;

  return <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
    <header><p className="text-sm text-zinc-500">{restaurantName} · Orders</p><h1 className="text-2xl font-bold">Ordering settings</h1><p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Configure pickup operations and Razorpay Test Mode. Online ordering stays off until you enable it.</p></header>
    {error && <p role="alert" aria-live="polite" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-100">{error}</p>}
    {saved && <p role="status" aria-live="polite" className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100"><CheckCircle2 size={16} />Settings saved.</p>}
    <form onSubmit={saveSettings} className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950 sm:p-6">
      <h2 className="text-lg font-semibold">Ordering and pickup</h2>
      <label className="flex items-start gap-3 rounded-xl border p-3"><input type="checkbox" checked={form.orderingEnabled} onChange={(event) => setForm({ ...form, orderingEnabled: event.target.checked })} className="mt-1 h-4 w-4 accent-emerald-700" /><span><strong className="block text-sm">Enable online ordering</strong><span className="text-xs text-zinc-500">Requires saved Razorpay Test Mode credentials and configured hours.</span></span></label>
      <label className="flex items-start gap-3 rounded-xl border p-3"><input type="checkbox" checked={form.orderingPaused} onChange={(event) => setForm({ ...form, orderingPaused: event.target.checked })} className="mt-1 h-4 w-4 accent-amber-600" /><span><strong className="block text-sm">Pause new orders</strong><span className="text-xs text-zinc-500">Existing paid orders remain visible to the kitchen.</span></span></label>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Opens<input type="time" required value={form.openTime} onChange={(event) => setForm({ ...form, openTime: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border bg-transparent px-3" /></label><label className="text-sm font-medium">Closes<input type="time" required value={form.closeTime} onChange={(event) => setForm({ ...form, closeTime: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border bg-transparent px-3" /><span className="text-xs text-zinc-500">A close time earlier than opening means the restaurant closes after midnight.</span></label></div>
      <div className="grid gap-4 sm:grid-cols-2">{fields.map((field) => <label key={field.key} className="text-sm font-medium">{field.label}<div className="mt-1 flex items-center gap-2"><input type="number" min={field.min} max={field.max} required value={form[field.key]} onChange={(event) => setNumber(field.key, event.target.value)} className="min-h-11 w-full rounded-lg border bg-transparent px-3" /><span className="w-20 shrink-0 text-xs text-zinc-500">{field.suffix}</span></div></label>)}<label className="text-sm font-medium">Packaging fee<input type="number" min={0} max={100000} step={1} required value={form.packagingFeePaise} onChange={(event) => setNumber("packagingFeePaise", event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border bg-transparent px-3" /><span className="text-xs text-zinc-500">Enter paise (100 paise = ₹1). Keep at 0 to hide the fee.</span></label></div>
      <label className="block text-sm font-medium">Customer policy<textarea minLength={30} maxLength={4000} required rows={5} value={form.policy} onChange={(event) => setForm({ ...form, policy: event.target.value })} className="mt-1 w-full rounded-lg border bg-transparent p-3 font-normal" /></label>
      <Button type="submit" disabled={saving} className="min-h-11">{saving ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save ordering settings</Button>
    </form>
    <form onSubmit={saveCredentials} className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950 sm:p-6">
      <div><h2 className="text-lg font-semibold">Razorpay Test Mode</h2><p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{help}</p></div>
      <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100"><AlertTriangle size={17} className="mt-0.5 shrink-0" /><p>Use test credentials only. Enable automatic capture in Razorpay. The fields below are write-only and stored encrypted; saved values are never returned to this page.</p></div>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Key ID<input required autoComplete="off" value={credentialFields.keyId} onChange={(event) => setCredentialFields({ ...credentialFields, keyId: event.target.value })} placeholder="rzp_test_…" className="mt-1 min-h-11 w-full rounded-lg border bg-transparent px-3 font-normal" /></label><label className="text-sm font-medium">API Key Secret<input required type="password" autoComplete="new-password" value={credentialFields.keySecret} onChange={(event) => setCredentialFields({ ...credentialFields, keySecret: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border bg-transparent px-3 font-normal" /></label><label className="text-sm font-medium sm:col-span-2">Webhook Secret<input required type="password" autoComplete="new-password" value={credentialFields.webhookSecret} onChange={(event) => setCredentialFields({ ...credentialFields, webhookSecret: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border bg-transparent px-3 font-normal" /></label></div>
      <div className="flex flex-wrap items-center gap-3"><Button type="submit" disabled={saving} variant="secondary" className="min-h-11">{saving ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save credentials</Button><span role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{credentialsSaved ? "Credentials saved." : credentialsConfigured ? "Test credentials are configured." : "No credentials saved."}</span></div>
      <p className="text-xs text-zinc-500">Subscribe the webhook to: {webhookEvents.join(", ") || "payment.authorized, payment.captured, payment.failed, refund.processed, refund.failed"}.</p>
    </form>
    <section id="refund-failures"><RefundFailurePanel failures={refundFailures} allowRetry /></section>
  </main>;
}
