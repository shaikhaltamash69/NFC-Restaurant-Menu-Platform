import { BrandIcon, type BrandIconName } from "@/components/icons/brand-icons";

type ContactLink = { label: string; href: string; external: boolean };

export function RestaurantContactGrid({ links, restaurantName, editorial = false }: { links: ContactLink[]; restaurantName: string; editorial?: boolean }) {
  const tone = editorial
    ? "border-[var(--menu-border)] bg-[var(--menu-bg)] text-[var(--menu-text)] hover:bg-[var(--menu-surface)] focus-visible:outline-[var(--menu-brand)]"
    : "border-border bg-surface text-text hover:bg-surface-2 focus-visible:outline-brand";
  return <nav aria-label={`Contact ${restaurantName}`} className="flex w-full flex-wrap justify-center gap-2">
    {links.map((link) => <a
      key={`${link.label}-${link.href}`}
      href={link.href}
      aria-label={`${link.label} ${restaurantName}`}
      title={link.label}
      target={link.external ? "_blank" : undefined}
      rel={link.external ? "noopener noreferrer" : undefined}
      className={`inline-flex min-h-[4.25rem] min-w-0 basis-[calc(50%-0.25rem)] flex-col items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-center text-xs font-medium shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:basis-[calc(33.333%-0.35rem)] lg:basis-[calc(20%-0.4rem)] ${tone}`}
    >
      <BrandIcon name={link.label as BrandIconName} className="h-5 w-5" />
      <span className="sr-only">{link.label}</span>
    </a>)}
  </nav>;
}
