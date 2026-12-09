import { normalizeWhatsApp, whatsappHref } from "@/lib/phone";

/**
 * TapMenu by Vyapaar - Site Configuration
 * Single source of truth for brand info, contact details, and links
 */

export const SITE_CONFIG = {
  name: "TapMenu",
  byline: "by Vyapaar",
  tagline: "Tap · Scan · Menu",
  description: "Your restaurant menu, one tap away. NFC + QR digital menus with no app required.",
  url: process.env.NEXT_PUBLIC_APP_URL || "https://tapmenu.myvyapaar.workers.dev",
  
  // Vyapaar contact
  contact: {
    contacts: [
      { label: "WhatsApp", number: "919372194085", display: "+91 93721 94085" },
      { label: "WhatsApp", number: "919136786098", display: "+91 91367 86098" },
    ],
    email: "vyapaar.business@gmail.com",
  },
  
  // Product family
  products: {
    vyapaar: {
      name: "Vyapaar",
      url: "https://myvyapaar.pages.dev",
      description: "Premium NFC + QR Smart Business Cards",
    },
    linkCard: {
      name: "LinkCard",
      url: "https://myvyapaar.pages.dev/#products",
      description: "Your Digital Identity",
    },
    tapCard: {
      name: "TapCard",
      url: "https://myvyapaar.pages.dev/#products",
      description: "Your Business Card",
    },
    tapMenu: {
      name: "TapMenu",
      url: process.env.NEXT_PUBLIC_APP_URL || "https://tapmenu.myvyapaar.workers.dev",
      description: "Your Restaurant Menu",
    },
  },
  
  // Demo restaurant
  demo: {
    slug: "momo",
    name: "Momos",
  },
  
  // Legal
  legal: {
    year: new Date().getFullYear(),
    owner: "Vyapaar",
    lastUpdated: "December 2026",
    reviewed: false,
  },
} as const;

/**
 * Generate WhatsApp link with pre-filled message
 */
export function getWhatsAppLink(message: string): string {
  const number = SITE_CONFIG.contact.contacts[0]?.number;
  return whatsappHref(number, message) ?? "#";
}

export function getWhatsAppContactLink(number: string, message?: string): string | null {
  return whatsappHref(number, message);
}

export function getPrimaryWhatsAppNumber(): string {
  return normalizeWhatsApp(SITE_CONFIG.contact.contacts[0]?.number) ?? "919372194085";
}

/**
 * Default WhatsApp messages
 */
export const WHATSAPP_MESSAGES = {
  getQuote: "Hi! I'm interested in getting TapMenu for my restaurant. Can you share the pricing and setup details?",
  requestAccess: "Hi! I'd like to request access to TapMenu for my restaurant.",
  support: "Hi! I need help with TapMenu.",
} as const;
