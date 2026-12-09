"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import { submitAccessRequest } from "./actions";

export function RequestAccessForm() {
  const [state, action, pending] = useActionState(submitAccessRequest, { ok: false, message: "" });

  if (state.ok) {
    return (
      <section className="space-y-5 rounded-2xl border border-emerald-200 bg-white p-7 shadow-xl dark:border-emerald-900 dark:bg-zinc-900">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" aria-hidden="true"><CheckCircle2 className="h-6 w-6" /></div>
        <h1 className="text-center text-2xl font-bold text-zinc-900 dark:text-white">Thanks! We&apos;ll contact you within 24 hours.</h1>
        <p className="text-center text-sm text-zinc-600 dark:text-zinc-300">Your request is with the TapMenu team. It hasn&apos;t created a login account.</p>
        {state.whatsappLink && <a href={state.whatsappLink} target="_blank" rel="noopener noreferrer" className="block rounded-xl bg-green-600 px-5 py-3 text-center font-semibold text-white hover:bg-green-700">Send details on WhatsApp</a>}
        <Link href="/" className="block text-center text-sm text-zinc-600 underline dark:text-zinc-300">Back to homepage</Link>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Request restaurant access</h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">Tell us about your restaurant. This sends an access request to our team; it does not create an account.</p>
      <form action={action} className="mt-6 space-y-4">
        <div className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
          <label htmlFor="website">Leave this field empty</label>
          <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">Your name<input name="name" autoComplete="name" required minLength={2} maxLength={120} className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700" /></label>
          <label className="space-y-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">Email<input name="email" type="email" autoComplete="email" required maxLength={254} className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700" /></label>
          <label className="space-y-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">WhatsApp phone (optional)<input name="phone" type="tel" autoComplete="tel" maxLength={32} placeholder="+91 93721 94085" className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700" /></label>
          <label className="space-y-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">Restaurant name<input name="restaurantName" required minLength={2} maxLength={140} className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700" /></label>
          <label className="space-y-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200 sm:col-span-2">City<input name="city" maxLength={100} autoComplete="address-level2" className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700" /></label>
        </div>
        <label className="block space-y-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">Anything else? (optional)<textarea name="message" rows={4} maxLength={1000} className="w-full resize-y rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700" /></label>
        <p className="text-xs leading-5 text-zinc-500 dark:text-zinc-400">By submitting, you agree we may contact you about TapMenu. See our <Link href="/privacy" className="underline">Privacy Policy</Link>.</p>
        {!state.ok && state.message && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{state.message}</p>}
        <button type="submit" disabled={pending} className="w-full rounded-xl bg-[#0a1a33] px-5 py-3 font-semibold text-white hover:bg-[#102b52] disabled:opacity-60">{pending ? "Sending…" : "Send access request"}</button>
      </form>
    </section>
  );
}
