"use client";

import { useState } from "react";
import { CircleAlert, RefreshCw } from "lucide-react";
import { TapMenuLogo } from "@/components/branding/tapmenu-logo";

export default function MenuError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const [retrying, setRetrying] = useState(false);

  return (
    <main className="grid min-h-dvh place-items-center bg-zinc-50 px-5 py-12 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <section className="w-full max-w-md space-y-5 rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
        <TapMenuLogo className="mx-auto h-8 text-[#0a1a33] dark:text-white" />
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"><CircleAlert aria-hidden="true" className="h-7 w-7" /></div>
        <h1 className="text-2xl font-bold">Menu temporarily unavailable</h1>
        <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">The menu is temporarily unavailable. Please ask the staff for the printed menu.</p>
        <button type="button" disabled={retrying} onClick={() => { setRetrying(true); retry(); }} className="inline-flex items-center gap-2 rounded-xl bg-[#0a1a33] px-5 py-3 font-semibold text-white hover:bg-[#102b52] disabled:opacity-60">
          <RefreshCw aria-hidden="true" className={`h-4 w-4 ${retrying ? "animate-spin" : ""}`} />
          Try again
        </button>
      </section>
    </main>
  );
}
