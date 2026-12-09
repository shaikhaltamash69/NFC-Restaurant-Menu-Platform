import Link from "next/link";
import {
  ArrowRight,
  Nfc,
  QrCode,
  ShieldCheck,
  FileSearch,
  Store,
  Terminal,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-[#faf9f7] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <header className="border-b border-zinc-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md sticky top-0 z-20">
        <div className="mx-auto max-w-6xl px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-lg">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary)] text-white">
              <Nfc className="h-5 w-5" />
            </span>
            <span>TapMenu</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/r/bombay-spice-house">
              <Button variant="ghost" size="sm">
                Demo Menu
              </Button>
            </Link>
            <Link href="/login">
              <Button size="sm">Sign In</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:py-20 space-y-16">
        {/* Hero */}
        <section className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 px-3.5 py-1 text-xs font-semibold text-amber-900 dark:text-amber-300">
            <Nfc className="h-3.5 w-3.5" />
            Built for Indian Restaurants • Tap & View in &lt;1s
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1]">
            One NFC tap. Your restaurant&apos;s live digital menu.
          </h1>

          <p className="text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Customers tap an NFC standee or scan a QR fallback to browse your
            full INR menu with veg/non-veg indicators, live offers, today&apos;s
            specials, and instant search—no app download, no login.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/r/bombay-spice-house?src=nfc">
              <Button size="lg" className="gap-2">
                Open Demo Menu
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/admin">
              <Button size="lg" variant="outline" className="gap-2">
                <Store className="h-4 w-4" />
                Restaurant Admin
              </Button>
            </Link>
            <Link href="/dev">
              <Button size="lg" variant="secondary" className="gap-2">
                <Terminal className="h-4 w-4" />
                Developer Console
              </Button>
            </Link>
          </div>
        </section>

        {/* Feature Cards */}
        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-6 space-y-2.5">
              <Zap className="h-6 w-6 text-[var(--primary)]" />
              <h2 className="font-bold text-base">Sub-second Mobile Load</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Statically cached with on-demand revalidation on every price or
                availability edit.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-2.5">
              <Store className="h-6 w-6 text-[var(--primary)]" />
              <h2 className="font-bold text-base">30-Second Owner Edits</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Mark dishes sold out with one tap, update INR prices inline, and
                launch time-boxed offers.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-2.5">
              <FileSearch className="h-6 w-6 text-[var(--primary)]" />
              <h2 className="font-bold text-base">AI Menu Digitization</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Upload menu photos or PDFs in the developer console, review
                extracted JSON side-by-side, and publish.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-2.5">
              <ShieldCheck className="h-6 w-6 text-[var(--primary)]" />
              <h2 className="font-bold text-base">Multi-Tenant RLS</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Strict Postgres Row Level Security isolates every restaurant,
                owner, and staff member.
              </p>
            </CardContent>
          </Card>
        </section>

        {/* NFC vs QR Quick Strip */}
        <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <QrCode className="h-5 w-5 text-[var(--primary)]" />
              Permanent NFC + QR URLs
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Write <code className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">/r/[slug]?src=nfc</code> once
              to your NFC cards. Every menu change updates live without ever
              re-encoding hardware.
            </p>
          </div>
          <Link href="/r/bombay-spice-house?src=qr" className="shrink-0">
            <Button variant="outline">Test QR Attribution</Button>
          </Link>
        </section>
      </main>
    </div>
  );
}
