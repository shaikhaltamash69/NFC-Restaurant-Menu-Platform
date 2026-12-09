"use client";

import * as React from "react";
import { SITE_CONFIG, getWhatsAppContactLink, WHATSAPP_MESSAGES } from "@/lib/site-config";

type QuoteButtonProps = { className?: string; children?: React.ReactNode; message?: string; menuTheme?: boolean };

export function QuoteButton({ className = "", children = "Get a quote", message = WHATSAPP_MESSAGES.getQuote, menuTheme = false }: QuoteButtonProps) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const firstLinkRef = React.useRef<HTMLAnchorElement>(null);
  const id = React.useId();
  const firstContact = SITE_CONFIG.contact.contacts[0];
  const fallback = getWhatsAppContactLink(firstContact.number, message) ?? "#";

  React.useEffect(() => {
    if (!open) return;
    firstLinkRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !rootRef.current) return;
      const focusable = Array.from(rootRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return <span ref={rootRef} className="relative inline-flex">
    <button ref={triggerRef} type="button" aria-haspopup="dialog" aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)} className={className}>{children}</button>
    <noscript><a href={fallback} target="_blank" rel="noopener noreferrer" className={className}>{children}</a></noscript>
    <div id={id} role="dialog" aria-label="Choose a WhatsApp contact" aria-modal={open || undefined} hidden={!open} style={menuTheme ? { backgroundColor: "var(--menu-surface, var(--surface))", color: "var(--menu-text, var(--foreground))", borderColor: "var(--menu-border, var(--border))" } : undefined} className="fixed inset-x-0 bottom-0 z-[70] rounded-t-2xl border border-platform-border bg-platform-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-platform-text shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-full sm:right-0 sm:mb-3 sm:w-80 sm:rounded-2xl">
      <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">Choose a WhatsApp contact</p><button type="button" aria-label="Close contact chooser" onClick={() => { setOpen(false); triggerRef.current?.focus(); }} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-platform-surface-2">×</button></div>
      <div className="grid gap-2">{SITE_CONFIG.contact.contacts.map((contact, index) => {
        const href = getWhatsAppContactLink(contact.number, message);
        if (!href) return null;
        return <a key={`${contact.number}-${index}`} ref={index === 0 ? firstLinkRef : undefined} href={href} target="_blank" rel="noopener noreferrer" style={menuTheme ? { borderColor: "var(--menu-border, var(--border))" } : undefined} className="flex min-h-11 items-center justify-between rounded-xl border border-platform-border px-3 text-sm hover:bg-platform-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-platform-brand">
          <span>{contact.label}</span><span className="text-platform-text-muted">{contact.display}</span>
        </a>;
      })}</div>
    </div>
  </span>;
}
