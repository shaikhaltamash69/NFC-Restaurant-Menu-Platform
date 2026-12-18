import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const DEFAULT_POLICY = "Free cancellation before the restaurant accepts your order. Cancellations after acceptance are not refundable. If the restaurant rejects your order or does not accept it within the stated acceptance window, the payment will be refunded automatically. Refunds usually take 5–7 working days to appear in the original payment account.";

export default async function RestaurantPolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let restaurant;
  try {
    const result = await getDb().query(
      `SELECT r.name, r.slug, r.address, r.city, r.phone, r.opening_hours, r.ordering_policy,
              p.email AS contact_email, r.ordering_enabled
       FROM public.restaurants r LEFT JOIN public.profiles p ON p.id=r.created_by
       WHERE r.slug=$1 AND r.status='active' LIMIT 1`, [slug],
    );
    restaurant = result.rows[0];
  } catch {
    notFound();
  }
  if (!restaurant) notFound();
  const hours = restaurant.opening_hours && typeof restaurant.opening_hours === "object"
    ? Object.entries(restaurant.opening_hours as Record<string, unknown>).filter((entry) => typeof entry[1] === "string")
    : [];

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 text-[var(--foreground)] sm:px-8 sm:py-16">
      <Link href={`/r/${encodeURIComponent(slug)}`} className="text-sm text-[var(--primary)] hover:underline">← Back to menu</Link>
      <header className="mt-8 border-b border-[var(--border)] pb-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">Restaurant information</p>
        <h1 className="mt-2 text-3xl font-bold">{restaurant.name}</h1>
        <p className="mt-3 text-sm text-[var(--text-muted)]">All prices are shown in Indian rupees (INR). Orders are for pickup only.</p>
      </header>

      <section className="grid gap-8 border-b border-[var(--border)] py-7 sm:grid-cols-2">
        <div><h2 className="font-semibold">Contact and address</h2>
          <address className="mt-2 space-y-1 text-sm not-italic text-[var(--text-muted)]">
            <p>{[restaurant.address, restaurant.city].filter(Boolean).join(", ") || "Address not provided"}</p>
            {restaurant.phone && <p><a href={`tel:${restaurant.phone}`} className="hover:underline">{restaurant.phone}</a></p>}
            {restaurant.contact_email && <p><a href={`mailto:${restaurant.contact_email}`} className="hover:underline">{restaurant.contact_email}</a></p>}
          </address>
        </div>
        <div><h2 className="font-semibold">Opening hours</h2>
          {hours.length ? <dl className="mt-2 space-y-1 text-sm text-[var(--text-muted)]">{hours.map(([day, value]) => <div key={day} className="flex justify-between gap-3"><dt>{day}</dt><dd>{String(value)}</dd></div>)}</dl> : <p className="mt-2 text-sm text-[var(--text-muted)]">Please contact the restaurant for today’s hours.</p>}
        </div>
      </section>

      <section className="border-b border-[var(--border)] py-7">
        <h2 className="text-xl font-semibold">Cancellation and refund policy</h2>
        <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[var(--text-muted)]">{restaurant.ordering_policy || DEFAULT_POLICY}</p>
      </section>

      <nav aria-label="Legal information" className="flex flex-wrap gap-x-5 gap-y-2 py-6 text-sm">
        <Link href="/privacy" className="text-[var(--primary)] hover:underline">Privacy policy</Link>
        <Link href="/terms" className="text-[var(--primary)] hover:underline">Terms of service</Link>
        <Link href={`/r/${encodeURIComponent(slug)}`} className="text-[var(--primary)] hover:underline">Restaurant menu</Link>
      </nav>
    </main>
  );
}
