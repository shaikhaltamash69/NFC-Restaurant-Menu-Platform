import Link from "next/link";
import { QuoteButton } from "@/components/homepage/quote-button";

export function MenuFooterCredit({ restaurantName, isEmbedded, isPreview }: { restaurantName: string; isEmbedded: boolean; isPreview: boolean }) {
  if (isEmbedded || isPreview) return null;
  const message = `Hi! I saw TapMenu at ${restaurantName} and want a digital menu for my restaurant.`;
  return <div className="mt-5 border-t border-[var(--menu-border)] pt-4 text-center text-[var(--menu-text-muted)]">
    <div className="flex flex-col items-center gap-1 sm:flex-row sm:justify-center sm:gap-3">
      <Link href="/?src=menu-footer" className="inline-flex min-h-11 items-center justify-center px-2 text-xs font-semibold hover:text-[var(--menu-text)]">Powered by TapMenu <span className="mx-1 opacity-60">·</span> Vyapaar</Link>
      <span aria-hidden="true" className="hidden text-[var(--menu-border)] sm:inline">|</span>
      <span className="text-xs">Need a menu like this?</span>
    </div>
    <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2">
      <QuoteButton message={message} menuTheme className="inline-flex min-h-11 items-center justify-center rounded-full px-3 text-xs font-semibold text-[var(--menu-brand)] hover:bg-[var(--menu-brand)]/10">Get yours on WhatsApp</QuoteButton>
      <Link href="/?src=menu-footer#how-it-works" className="inline-flex min-h-11 items-center justify-center rounded-full px-3 text-xs font-medium hover:bg-[var(--menu-brand)]/10 hover:text-[var(--menu-text)]">See how it works</Link>
    </div>
  </div>;
}
