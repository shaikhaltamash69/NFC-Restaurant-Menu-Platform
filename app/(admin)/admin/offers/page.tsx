import { Suspense } from "react";
import { OffersManager } from "@/components/admin/offers-manager";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminContext } from "@/lib/auth-context";
import { getDb } from "@/lib/db";
import type { Category, MenuItem, Offer, OfferTarget } from "@/types/database";

async function AdminOffersContent() {
  const ctx = await requireAdminContext();
  const db = getDb();

  // Get offers with their targets
  const offersResult = await db.query(
    `SELECT o.*, 
            json_agg(
              json_build_object(
                'id', ot.id,
                'offer_id', ot.offer_id,
                'target_type', CASE 
                  WHEN ot.category_id IS NOT NULL THEN 'category'
                  WHEN ot.item_id IS NOT NULL THEN 'item'
                  ELSE 'all'
                END,
                'target_id', COALESCE(ot.category_id, ot.item_id),
                'created_at', ot.created_at
              )
            ) FILTER (WHERE ot.id IS NOT NULL) as targets
     FROM public.offers o
     LEFT JOIN public.offer_targets ot ON o.id = ot.offer_id
     WHERE o.restaurant_id = $1
     GROUP BY o.id
     ORDER BY o.created_at DESC`,
    [ctx.restaurant.id]
  );

  // Get categories
  const catsResult = await db.query(
    `SELECT * FROM public.categories 
     WHERE restaurant_id = $1 
     ORDER BY sort_order ASC`,
    [ctx.restaurant.id]
  );

  // Get items
  const itemsResult = await db.query(
    `SELECT * FROM public.items 
     WHERE restaurant_id = $1 
     ORDER BY name ASC`,
    [ctx.restaurant.id]
  );

  const offers = (offersResult.rows as Array<Offer & { targets?: OfferTarget[] | null }>).map(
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
      categories={catsResult.rows as Category[]}
      items={itemsResult.rows as MenuItem[]}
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
