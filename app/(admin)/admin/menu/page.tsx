import { Suspense } from "react";
import { MenuManager } from "@/components/admin/menu-manager";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminContext } from "@/lib/auth-context";
import { getDb } from "@/lib/db";
import type { Category, ItemAddon, ItemVariant, MenuItem } from "@/types/database";

async function AdminMenuContent() {
  const ctx = await requireAdminContext();
  const db = getDb();

  // Get categories
  const catsResult = await db.query(
    `SELECT * FROM public.categories 
     WHERE restaurant_id = $1 
     ORDER BY sort_order ASC`,
    [ctx.restaurant.id]
  );

  // Get items with variants
  const itemsResult = await db.query(
    `SELECT i.*, 
            COALESCE(
              json_agg(
                json_build_object('id', v.id, 'item_id', v.item_id, 'label', v.label, 'price', v.price)
                ORDER BY v.id
              ) FILTER (WHERE v.id IS NOT NULL),
              '[]'
            ) as variants
     FROM public.items i
     LEFT JOIN public.item_variants v ON i.id = v.item_id
     WHERE i.restaurant_id = $1
     GROUP BY i.id
     ORDER BY i.sort_order ASC`,
    [ctx.restaurant.id]
  );

  const categories = catsResult.rows as Category[];
  const items = (itemsResult.rows as Array<
    MenuItem & { variants?: ItemVariant[]; addons?: ItemAddon[] }
  >).map((it) => ({
    ...it,
    base_price: Number(it.base_price),
    variants: (it.variants ?? [])
      .map((v) => ({ ...v, price: Number(v.price) }))
      .sort((a, b) => a.sort_order - b.sort_order),
    addons: (it.addons ?? [])
      .map((a) => ({ ...a, price: Number(a.price) }))
      .sort((a, b) => a.sort_order - b.sort_order),
  }));

  const versionKey = `${categories.map((c) => c.updated_at).join(",")}|${items
    .map((i) => i.updated_at)
    .join(",")}`;

  return (
    <MenuManager
      key={versionKey}
      restaurantId={ctx.restaurant.id}
      effectiveRole={ctx.effectiveRole}
      initialCategories={categories}
      initialItems={items}
    />
  );
}

export default function AdminMenuPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <AdminMenuContent />
    </Suspense>
  );
}
