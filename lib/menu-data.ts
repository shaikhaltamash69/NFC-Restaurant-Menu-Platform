import { unstable_cache } from "next/cache";
import { getDb } from "@/lib/db";
import { safeErrorCode } from "@/lib/safe-error";
import { retryTransientRead } from "@/lib/read-retry";
import { DEMO_RESTAURANT_SLUG, getDemoMenuData } from "@/lib/demo-data";
import type {
  Category,
  DailySpecial,
  ItemAddon,
  ItemVariant,
  MenuItem,
  Offer,
  OfferTarget,
  PublicMenuData,
  Restaurant,
} from "@/types/database";

export type MenuLookupResult =
  | { kind: "ok"; data: PublicMenuData }
  | { kind: "redirect"; toSlug: string }
  | { kind: "suspended"; name: string }
  | { kind: "not_found" };

function readQuery(db: ReturnType<typeof getDb>, text: string, values: unknown[] = []) {
  return retryTransientRead(() => db.query(text, values as any[]));
}

export async function getPublicMenuBySlug(
  slug: string
): Promise<MenuLookupResult> {
  try {
    const db = getDb();

    // Query restaurant by slug (only active ones are visible to public via RLS)
    const restaurantResult = await readQuery(db,
      `SELECT * FROM public.restaurants WHERE slug = $1 AND status = 'active' LIMIT 1`,
      [slug]
    );

    if (restaurantResult.rows.length === 0) {
      // Check slug redirects
      const redirectResult = await readQuery(db,
        `SELECT r.slug, r.status 
         FROM public.slug_redirects sr 
         JOIN public.restaurants r ON sr.new_slug = r.slug 
         WHERE sr.old_slug = $1 AND r.status = 'active'
         LIMIT 1`,
        [slug]
      );

      if (redirectResult.rows.length > 0) {
        return { kind: "redirect", toSlug: redirectResult.rows[0].slug };
      }

      // Check if restaurant exists but is suspended
      const suspendedResult = await readQuery(db,
        `SELECT name, status FROM public.restaurants WHERE slug = $1 AND status = 'suspended' LIMIT 1`,
        [slug]
      );

      if (suspendedResult.rows.length > 0) {
        return { kind: "suspended", name: suspendedResult.rows[0].name };
      }

      // Fall back to demo data for demo slug
      if (slug === DEMO_RESTAURANT_SLUG) {
        return { kind: "ok", data: getDemoMenuData() };
      }

      return { kind: "not_found" };
    }

    const restaurant = restaurantResult.rows[0];
    const getCachedMenu = unstable_cache(async () => {
    // Fetch categories
    const categoriesResult = await readQuery(db,
      `SELECT * FROM public.categories 
       WHERE restaurant_id = $1 AND is_visible = true 
       ORDER BY sort_order ASC`,
      [restaurant.id]
    );

    // Fetch items with variants
    const itemsResult = await readQuery(db,
      `SELECT 
        i.*,
        COALESCE(
          json_agg(
            json_build_object(
              'id', v.id,
              'item_id', v.item_id,
              'label', v.label,
              'price', v.price,
              'sort_order', v.sort_order,
              'created_at', v.created_at
            ) ORDER BY v.sort_order
          ) FILTER (WHERE v.id IS NOT NULL),
          '[]'
        ) as variants
       FROM public.items i
       LEFT JOIN public.item_variants v ON i.id = v.item_id
       WHERE i.restaurant_id = $1 
         AND i.is_visible = true 
         AND i.status = 'published'
       GROUP BY i.id
       ORDER BY i.category_id, i.sort_order ASC`,
      [restaurant.id]
    );

    // Fetch offers with targets
    const offersResult = await readQuery(db,
      `SELECT 
        o.*,
        COALESCE(
          json_agg(
            json_build_object(
              'id', ot.id,
              'offer_id', ot.offer_id,
              'category_id', ot.category_id,
              'item_id', ot.item_id
            )
          ) FILTER (WHERE ot.id IS NOT NULL),
          '[]'
        ) as targets
       FROM public.offers o
       LEFT JOIN public.offer_targets ot ON o.id = ot.offer_id
       WHERE o.restaurant_id = $1 AND o.is_active = true
       GROUP BY o.id`,
      [restaurant.id]
    );

    // Fetch today's specials
    const specialsResult = await readQuery(db,
      `SELECT * FROM public.daily_specials 
       WHERE restaurant_id = $1 
       ORDER BY created_at DESC`,
      [restaurant.id]
    );

    const categories = categoriesResult.rows;
    const items = itemsResult.rows.map((item: any) => ({
      ...item,
      base_price: Number(item.base_price),
      variants: (item.variants || []).map((v: any) => ({
        ...v,
        price: Number(v.price),
      })),
      addons: [], // Add-ons can be fetched separately if needed
    }));

    const offers = offersResult.rows.map((o: any) => ({
      ...o,
      discount_value: Number(o.discount_value),
      targets: o.targets || [],
    }));

    const specials = specialsResult.rows;

    return {
      data: {
        restaurant,
        categories,
        items,
        offers,
        specials,
      },
    };
    }, ["public-menu", slug, String(restaurant.id)], {
      revalidate: 3600,
      tags: [`menu-slug-${slug}`, `menu-${restaurant.id}`],
    });

    return { kind: "ok", ...(await getCachedMenu()) };
  } catch (error) {
    console.error("[menu] read_failed", safeErrorCode(error));
    // Fall back to demo data for demo slug
    if (slug === DEMO_RESTAURANT_SLUG) {
      return { kind: "ok", data: getDemoMenuData() };
    }
    throw error;
  }
}

export async function getActiveRestaurantSlugs(): Promise<string[]> {
  try {
    const db = getDb();
    const result = await readQuery(db,
      `SELECT slug FROM public.restaurants WHERE status = 'active' LIMIT 50`
    );
    const slugs = result.rows.map((r) => r.slug as string).filter(Boolean);
    return slugs.length > 0 ? slugs : [DEMO_RESTAURANT_SLUG];
  } catch (error) {
    console.error("[menu] slug_list_failed", safeErrorCode(error));
    return [DEMO_RESTAURANT_SLUG];
  }
}
