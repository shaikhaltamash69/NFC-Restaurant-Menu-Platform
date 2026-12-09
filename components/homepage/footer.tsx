import Link from "next/link";
import type { ReactNode } from "react";
import { TapMenuLogo } from "@/components/branding/tapmenu-logo";
import { SITE_CONFIG, getWhatsAppContactLink } from "@/lib/site-config";

const linkClass = "inline-flex min-h-11 items-center text-sm text-platform-text-muted transition-colors hover:text-platform-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-platform-brand";

export function Footer() {
  return <footer className="border-t border-platform-border bg-platform-surface text-platform-text">
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10 flex flex-col gap-3 border-b border-platform-border pb-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3"><TapMenuLogo size="md" className="text-platform-text" /><span className="text-sm text-platform-text-muted">by Vyapaar</span></div>
          <p className="mt-3 max-w-sm text-sm text-platform-text-muted">Digital menus for restaurants. Tap · Scan · Menu.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        <FooterColumn title="Explore">
          <a className={linkClass} href="/#how-it-works">How it works</a><a className={linkClass} href="/#features">Features</a><a className={linkClass} href="/#demo">Demo</a><a className={linkClass} href="/#faq">FAQ</a>
        </FooterColumn>
        <FooterColumn title="For restaurants">
          <Link className={linkClass} href="/request-access">Request access</Link><Link className={linkClass} href="/login">Owner login</Link><Link className={linkClass} href={`/r/${SITE_CONFIG.demo.slug}`}>See live demo</Link>
        </FooterColumn>
        <FooterColumn title="Vyapaar family">
          <a className={linkClass} href="https://myvyapaar.pages.dev/#products" target="_blank" rel="noopener noreferrer">LinkCard</a><a className={linkClass} href="https://myvyapaar.pages.dev/#products" target="_blank" rel="noopener noreferrer">TapCard</a><a className={linkClass} href="https://myvyapaar.pages.dev/" target="_blank" rel="noopener noreferrer">Visit Vyapaar</a>
        </FooterColumn>
        <FooterColumn title="Talk to us">
          {SITE_CONFIG.contact.contacts.map((contact, index) => <a key={`${contact.number}-${index}`} className={linkClass} href={getWhatsAppContactLink(contact.number) ?? undefined} target="_blank" rel="noopener noreferrer">{contact.display}</a>)}
          <a className={linkClass} href={`mailto:${SITE_CONFIG.contact.email}`}>{SITE_CONFIG.contact.email}</a>
        </FooterColumn>
      </div>

      <div className="mt-10 flex flex-col gap-3 border-t border-platform-border pt-6 text-sm text-platform-text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} Vyapaar. All rights reserved.</p>
        <nav aria-label="Legal" className="flex flex-wrap gap-x-5"><Link className={linkClass} href="/privacy">Privacy Policy</Link><Link className={linkClass} href="/terms">Terms of Service</Link></nav>
        <a className={linkClass} href="https://myvyapaar.pages.dev/" target="_blank" rel="noopener noreferrer">Powered by Vyapaar</a>
      </div>
    </div>
  </footer>;
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return <section className="flex flex-col items-start" aria-label={title}><h2 className="mb-2 text-sm font-semibold text-platform-text">{title}</h2>{children}</section>;
}
