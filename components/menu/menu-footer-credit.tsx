import Link from "next/link";
import Image from "next/image";
import { QuoteButton } from "@/components/homepage/quote-button";

export function MenuFooterCredit({ restaurantName, restaurantSlug, isEmbedded, isPreview, themeMode }: { restaurantName: string; restaurantSlug?: string; isEmbedded: boolean; isPreview: boolean; themeMode?: "light" | "dark" }) {
  if (isEmbedded || isPreview) return null;
  const message = `Hi! I saw TapMenu at ${restaurantName} and want a digital menu for my restaurant.`;
  return <div data-menu-theme={themeMode ?? "auto"} className="menu-footer-credit mt-6 border-t border-[var(--menu-border)] pt-5 text-[var(--menu-text-muted)]">
    <div className="mx-auto grid max-w-3xl grid-cols-1 items-center gap-5 rounded-2xl border border-[var(--menu-border)] bg-[var(--menu-bg)]/70 px-4 py-5 sm:px-6 lg:grid-cols-[1fr_auto] lg:gap-8">
      <Link href="/?src=menu-footer" aria-label="Powered by Vyapaar" className="inline-flex min-h-10 items-center justify-center gap-2 justify-self-center rounded-full px-2 transition hover:opacity-75 lg:justify-self-start">
        <span className="shrink-0 text-xs">Powered by</span>
        <Image src="/vyapaar-logo-light.png" alt="Vyapaar" width={160} height={40} className="vyapaar-logo-light h-7 w-28 object-contain" />
        <Image src="/vyapaar-logo-dark.png" alt="Vyapaar" width={160} height={40} className="vyapaar-logo-dark h-7 w-28 object-contain" />
      </Link>
      <div className="flex min-w-0 flex-col items-center gap-3 border-t border-[var(--menu-border)] pt-4 sm:flex-row sm:flex-wrap sm:justify-center lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
        <span className="shrink-0 text-xs font-medium">Need a menu like this?</span>
        <div className="flex w-full flex-wrap items-center justify-center gap-2 sm:w-auto">
          <QuoteButton message={message} menuTheme className="inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-full bg-[var(--menu-brand)] px-4 text-xs font-semibold text-white transition hover:opacity-90">Get yours on WhatsApp</QuoteButton>
          <Link href="/?src=menu-footer#how-it-works" className="inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-medium transition hover:bg-[var(--menu-brand)]/10 hover:text-[var(--menu-text)]">How it works</Link>
        </div>
      </div>
    </div>
    {restaurantSlug && <nav aria-label="Restaurant policy" className="mt-3 text-center text-xs"><Link href={`/r/${encodeURIComponent(restaurantSlug)}/policy`} className="underline-offset-4 hover:underline">Refund and cancellation policy</Link></nav>}
  </div>;
}
