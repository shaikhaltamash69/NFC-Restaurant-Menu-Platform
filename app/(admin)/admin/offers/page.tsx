import { Suspense } from "react";
import { OffersManager } from "@/components/admin/offers-manager";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminContext } from "@/lib/auth-context";
import { createClient } from "@/lib/supabase/server";
import type { Category, MenuItem, Offer, OfferTarget } from "@/types/database";

async function AdminOffersContent() {
  const ctx = await requireAdminContext();
  const supabase = await createClient();

  const [{ data: offersData }, { data: catsData }, { data: itemsData }] =
    await Promise.all([
      supabase
        .from("offers")
        .select("*, targets:offer_targets(*)")
        .eq("restaurant_id", ctx.restaurant.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("categories")
        .select("*")
        .eq("restaurant_id", ctx.restaurant.id)
        .is("deleted_at", null)
        .order("sort_order", { ascending: true }),
      supabase
        .from("items")
        .select("*")
        .eq("restaurant_id", ctx.restaurant.id)
        .is("deleted_at", null)
        .order("name", { ascending: true }),
    ]);

  const offers = ((offersData ?? []) as Array<Offer & { targets?: OfferTarget[] }>).map(
    (o) => ({
      ...o,
      discount_value: Number(o.discount_value),
      targets: o.targets ?? [],
    })
  );

  return (
    <OffersManager
      effectiveRole={ctx.effectiveRole}
      initialOffers={offers}
      categories={(catsData ?? []) as Category[]}
      items={(itemsData ?? []) as MenuItem[]}
    />
  );
}

export default function AdminOffersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <AdminOffersContent />
    </Suspense>
  );
}
