import { Suspense } from "react";
import { AuthLayout } from "@/components/auth/auth-layout";
import { signOutAction } from "@/app/actions/auth";
import { SITE_CONFIG } from "@/lib/site-config";

function PendingContent({ verify }: { verify?: string }) {
  return <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
    <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"><span aria-hidden="true" className="text-2xl">…</span></div>
    <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Your account is awaiting approval</h1>
    <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">{verify === "1" ? "Verify your email address, then sign in again to finish accepting your invitation." : "Your account does not have restaurant access yet. Contact us if you believe this is a mistake."}</p>
    <a href={`${SITE_CONFIG.contact.whatsapp.link}?text=${encodeURIComponent("Hi! My TapMenu account is awaiting approval. Could you help me?")}`} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-xl bg-green-600 px-5 py-2.5 font-medium text-white hover:bg-green-700">Contact us on WhatsApp</a>
    <form action={signOutAction}><button type="submit" className="block w-full rounded-xl border border-zinc-300 px-5 py-2.5 font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800">Sign out</button></form>
  </section>;
}

async function PendingContentFromRequest({ searchParams }: { searchParams: Promise<{ verify?: string }> }) {
  const { verify } = await searchParams;
  return <PendingContent verify={verify} />;
}

export default function PendingPage({ searchParams }: { searchParams: Promise<{ verify?: string }> }) {
  return <AuthLayout><Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />}><PendingContentFromRequest searchParams={searchParams} /></Suspense></AuthLayout>;
}
