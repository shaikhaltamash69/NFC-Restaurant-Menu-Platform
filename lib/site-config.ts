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
    whatsapp: {
      number: "919372194085",
      displayNumber: "+91 93721 94085",
      link: "https://wa.me/919372194085",
    },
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
      url: "https://myvyapaar.pages.dev/#linkcard",
      description: "Your Digital Identity",
    },
    tapCard: {
      name: "TapCard",
      url: "https://myvyapaar.pages.dev/#tapcard",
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
  },
} as const;

/**
 * Generate WhatsApp link with pre-filled message
 */
export function getWhatsAppLink(message: string): string {
  const encoded = encodeURIComponent(message);
  return `${SITE_CONFIG.contact.whatsapp.link}?text=${encoded}`;
}

/**
 * Default WhatsApp messages
 */
export const WHATSAPP_MESSAGES = {
  getQuote: "Hi! I'm interested in getting TapMenu for my restaurant. Can you share the pricing and setup details?",
  requestAccess: "Hi! I'd like to request access to TapMenu for my restaurant.",
  support: "Hi! I need help with TapMenu.",
} as const;
