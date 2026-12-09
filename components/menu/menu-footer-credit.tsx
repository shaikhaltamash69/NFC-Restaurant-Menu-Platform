import Link from "next/link";
import { QuoteButton } from "@/components/homepage/quote-button";
import { SITE_CONFIG } from "@/lib/site-config";

export function MenuFooterCredit({ restaurantName, isEmbedded, isPreview }: { restaurantName: string; isEmbedded: boolean; isPreview: boolean }) {
  if (isEmbedded || isPreview) return null;
  const message = `Hi! I saw TapMenu at ${restaurantName} and want a digital menu for my restaurant.`;
  return <div className="mt-5 border-t border-[var(--menu-border)] pt-3 text-center text-[var(--menu-text-muted)]">
    <Link href="/?src=menu-footer" className="inline-flex min-h-11 items-center justify-center px-2 text-xs font-semibold hover:text-[var(--menu-text)]">Powered by TapMenu · Vyapaar</Link>
    <p className="text-xs">Want a digital menu like this for your restaurant?</p>
    <div className="flex flex-wrap items-center justify-center gap-x-3">
      <QuoteButton message={message} menuTheme className="inline-flex min-h-11 items-center px-2 text-xs font-medium underline underline-offset-2 hover:text-[var(--menu-text)]">Get yours on WhatsApp</QuoteButton>
      <Link href="/?src=menu-footer#how-it-works" className="inline-flex min-h-11 items-center px-2 text-xs underline underline-offset-2 hover:text-[var(--menu-text)]">See how it works</Link>
    </div>
    <p className="text-[10px]">Made by Vyapaar · {SITE_CONFIG.contact.contacts.map((contact) => contact.display).join(" · ")}</p>
  </div>;
}
