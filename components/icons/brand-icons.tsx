import { useId } from "react";

export type BrandIconName = "Instagram" | "WhatsApp" | "Directions" | "Website" | "Call";

export function BrandIcon({ name, className = "h-4 w-4" }: { name: BrandIconName; className?: string }) {
  const gradientId = `instagram-${useId().replace(/:/g, "")}`;
  const common = { className, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true as const };
  if (name === "Instagram") return (
    <svg {...common}>
      <defs><linearGradient id={gradientId} x1="3" y1="21" x2="21" y2="3" gradientUnits="userSpaceOnUse"><stop stopColor="#FEDA75"/><stop offset=".45" stopColor="#D62976"/><stop offset="1" stopColor="#4F5BD5"/></linearGradient></defs>
      <rect x="3" y="3" width="18" height="18" rx="5" stroke={`url(#${gradientId})`} strokeWidth="2"/>
      <circle cx="12" cy="12" r="4" stroke={`url(#${gradientId})`} strokeWidth="2"/>
      <circle cx="17.5" cy="6.8" r="1" fill="#D62976"/>
    </svg>
  );
  if (name === "WhatsApp") return (
    <svg {...common} className={`${className} text-[#16875d] dark:text-[#52d69a]`}>
      <path d="M20.2 11.7a8.2 8.2 0 0 1-12.1 7.2L3 20l1.2-4.8a8.2 8.2 0 1 1 16-3.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="M8.2 7.8c.3-.5.6-.5 1-.5h.4c.2 0 .4.1.5.4l.8 1.9c.1.3.1.5-.1.7l-.6.7c-.2.2-.2.4 0 .7.5.9 1.3 1.7 2.2 2.2.3.2.5.2.7-.1l.8-.9c.2-.2.4-.3.7-.2l1.8.8c.3.1.4.3.4.6 0 .5-.2 1.3-.8 1.8-.6.6-1.4.9-2.3.7-1.1-.2-2.7-.9-4.2-2.3-1.7-1.6-2.6-3.5-2.8-4.6-.2-.8.2-1.5.7-1.9Z" fill="currentColor"/>
    </svg>
  );
  if (name === "Directions") return (
    <svg {...common} className={`${className} text-[#d93025] dark:text-[#ff786f]`}>
      <path d="M12 21s7-6.7 7-12a7 7 0 1 0-14 0c0 5.3 7 12 7 12Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
      <circle cx="12" cy="9" r="2.3" stroke="currentColor" strokeWidth="1.8"/>
    </svg>
  );
  if (name === "Website") return (
    <svg {...common} className={`${className} text-text-muted`}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8"/>
      <path d="M3.5 12h17M12 3c2.2 2.4 3.3 5.4 3.3 9S14.2 18.6 12 21c-2.2-2.4-3.3-5.4-3.3-9S9.8 5.4 12 3Z" stroke="currentColor" strokeWidth="1.6"/>
    </svg>
  );
  return (
    <svg {...common} className={`${className} text-text-muted`}>
      <path d="M7 3.8h3l1.5 4-2 1.6a15 15 0 0 0 5.1 5.1l1.6-2 4 1.5v3c0 1.2-1 2.2-2.2 2.2C10.7 19.2 4.8 13.3 4.8 6c0-1.2 1-2.2 2.2-2.2Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
    </svg>
  );
}
