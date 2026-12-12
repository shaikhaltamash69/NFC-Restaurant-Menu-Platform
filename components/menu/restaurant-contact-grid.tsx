import { BrandIcon, type BrandIconName } from "@/components/icons/brand-icons";

type ContactLink = { label: string; href: string; external: boolean };

export function RestaurantContactGrid({ links, restaurantName, editorial = false }: { links: ContactLink[]; restaurantName: string; editorial?: boolean }) {
  const tone = editorial
    ? "border-[var(--menu-border)] bg-[var(--menu-bg)] text-[var(--menu-text)] hover:bg-[var(--menu-surface)] focus-visible:outline-[var(--menu-brand)]"
    : "border-border bg-surface text-text hover:bg-surface-2 focus-visible:outline-brand";
  return <nav aria-label={`Contact ${restaurantName}`} className="grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-2">
    {links.map((link) => <a
      key={`${link.label}-${link.href}`}
      href={link.href}
      aria-label={`${link.label} ${restaurantName}`}
      target={link.external ? "_blank" : undefined}
      rel={link.external ? "noopener noreferrer" : undefined}
      className={`inline-flex min-h-16 min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-center text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${tone}`}
    >
      <BrandIcon name={link.label as BrandIconName} className="h-5 w-5" />
      <span className="truncate">{link.label}</span>
    </a>)}
  </nav>;
}
