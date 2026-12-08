"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  requireAdminContext,
  revalidateRestaurantCache,
  exitImpersonation,
} from "@/lib/auth-context";
import { logAuditEvent } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { deleteRestaurantImage } from "@/lib/storage";

function assertOwnerOrDev(effectiveRole: string) {
  if (effectiveRole !== "owner" && effectiveRole !== "developer") {
    throw new Error("Only restaurant owners can perform this action.");
  }
}

export async function exitImpersonationAction() {
  await exitImpersonation();
  redirect("/dev");
}

// ============================================================================
// Categories CRUD & Reorder
// ============================================================================
const categorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(120),
  nameHi: z.string().max(120).optional().default(""),
  nameMr: z.string().max(120).optional().default(""),
  isVisible: z.boolean().default(true),
  availableFrom: z.string().nullable().optional(),
  availableTo: z.string().nullable().optional(),
});

export async function saveCategoryAction(
  input: z.infer<typeof categorySchema>
) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const parsed = categorySchema.parse(input);
  const db = getDb();

  const nameI18n: Record<string, string> = {};
  if (parsed.nameHi?.trim()) nameI18n.hi = parsed.nameHi.trim();
  if (parsed.nameMr?.trim()) nameI18n.mr = parsed.nameMr.trim();

  if (parsed.id) {
    // Update existing category
    await db.query(
      `UPDATE public.categories 
       SET name = $1, name_i18n = $2, is_visible = $3, 
           available_from = $4, available_to = $5, updated_at = NOW()
       WHERE id = $6 AND restaurant_id = $7`,
      [
        parsed.name.trim(),
        JSON.stringify(nameI18n),
        parsed.isVisible,
        parsed.availableFrom || null,
        parsed.availableTo || null,
        parsed.id,
        ctx.restaurant.id,
      ]
    );

    await logAuditEvent({
      actorId: ctx.auth.userId,
      restaurantId: ctx.restaurant.id,
      action: "update",
      entity: "category",
      entityId: parsed.id,
      diff: { name: parsed.name },
    });
  } else {
    // Get max sort_order
    const countResult = await db.query(
      `SELECT COALESCE(MAX(sort_order), 0) as max_sort FROM public.categories 
       WHERE restaurant_id = $1`,
      [ctx.restaurant.id]
    );
    const sortOrder = (countResult.rows[0]?.max_sort || 0) + 1;

    // Insert new category
    const result = await db.query(
      `INSERT INTO public.categories 
        (restaurant_id, name, name_i18n, is_visible, available_from, available_to, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        ctx.restaurant.id,
        parsed.name.trim(),
        JSON.stringify(nameI18n),
        parsed.isVisible,
        parsed.availableFrom || null,
        parsed.availableTo || null,
        sortOrder,
      ]
    );

    await logAuditEvent({
      actorId: ctx.auth.userId,
      restaurantId: ctx.restaurant.id,
      action: "create",
      entity: "category",
      entityId: result.rows[0].id,
      diff: { name: parsed.name },
    });
  }

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

export async function deleteCategoryAction(categoryId: string) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const db = getDb();

  await db.query(
    `DELETE FROM public.categories WHERE id = $1 AND restaurant_id = $2`,
    [categoryId, ctx.restaurant.id]
  );

  await logAuditEvent({
    actorId: ctx.auth.userId,
    restaurantId: ctx.restaurant.id,
    action: "delete",
    entity: "category",
    entityId: categoryId,
  });

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

export async function reorderCategoriesAction(orderedIds: string[]) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const db = getDb();

  // Update all in a transaction
  await db.query('BEGIN');
  try {
    for (let i = 0; i < orderedIds.length; i++) {
      await db.query(
        `UPDATE public.categories SET sort_order = $1 
         WHERE id = $2 AND restaurant_id = $3`,
        [i + 1, orderedIds[i], ctx.restaurant.id]
      );
    }
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

// ============================================================================
// Items CRUD, Quick Toggle, Inline Price, Reorder & Bulk Actions
// ============================================================================
const variantSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().min(1).max(60),
  price: z.number().min(0),
});

const itemSchema = z.object({
  id: z.string().uuid().optional(),
  categoryId: z.string().uuid(),
  name: z.string().min(1).max(160),
  nameHi: z.string().max(160).optional().default(""),
  nameMr: z.string().max(160).optional().default(""),
  description: z.string().max(600).optional().default(""),
  descriptionHi: z.string().max(600).optional().default(""),
  basePrice: z.number().min(0),
  imageUrl: z.string().nullable().optional(),
  diet: z.enum(["veg", "non_veg", "egg", "vegan"]),
  spiceLevel: z.number().int().min(0).max(5).nullable().optional(),
  tags: z.array(z.string()).default([]),
  allergens: z.array(z.string()).default([]),
  isAvailable: z.boolean().default(true),
  isVisible: z.boolean().default(true),
  status: z.enum(["draft", "published"]).default("published"),
  variants: z.array(variantSchema).default([]),
});

export async function saveItemAction(input: z.infer<typeof itemSchema>) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const parsed = itemSchema.parse(input);
  const db = getDb();

  const nameI18n: Record<string, string> = {};
  if (parsed.nameHi?.trim()) nameI18n.hi = parsed.nameHi.trim();
  if (parsed.nameMr?.trim()) nameI18n.mr = parsed.nameMr.trim();

  const descI18n: Record<string, string> = {};
  if (parsed.descriptionHi?.trim()) descI18n.hi = parsed.descriptionHi.trim();

  await db.query('BEGIN');
  try {
    let itemId = parsed.id;

    if (itemId) {
      // Update existing item
      await db.query(
        `UPDATE public.items 
         SET category_id = $1, name = $2, name_i18n = $3, description = $4, description_i18n = $5,
             base_price = $6, image_url = $7, diet = $8, spice_level = $9, tags = $10,
             allergens = $11, is_available = $12, is_visible = $13, status = $14, updated_at = NOW()
         WHERE id = $15 AND restaurant_id = $16`,
        [
          parsed.categoryId,
          parsed.name.trim(),
          JSON.stringify(nameI18n),
          parsed.description?.trim() || "",
          JSON.stringify(descI18n),
          parsed.basePrice,
          parsed.imageUrl || null,
          parsed.diet,
          parsed.spiceLevel || null,
          parsed.tags,
          parsed.allergens,
          parsed.isAvailable,
          parsed.isVisible,
          parsed.status,
          itemId,
          ctx.restaurant.id,
        ]
      );

      // Delete existing variants
      await db.query(`DELETE FROM public.item_variants WHERE item_id = $1`, [itemId]);
    } else {
      // Get max sort_order for category
      const sortResult = await db.query(
        `SELECT COALESCE(MAX(sort_order), 0) as max_sort FROM public.items 
         WHERE restaurant_id = $1 AND category_id = $2`,
        [ctx.restaurant.id, parsed.categoryId]
      );
      const sortOrder = (sortResult.rows[0]?.max_sort || 0) + 1;

      // Insert new item
      const result = await db.query(
        `INSERT INTO public.items 
          (restaurant_id, category_id, name, name_i18n, description, description_i18n,
           base_price, image_url, diet, spice_level, tags, allergens,
           is_available, is_visible, status, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         RETURNING id`,
        [
          ctx.restaurant.id,
          parsed.categoryId,
          parsed.name.trim(),
          JSON.stringify(nameI18n),
          parsed.description?.trim() || "",
          JSON.stringify(descI18n),
          parsed.basePrice,
          parsed.imageUrl || null,
          parsed.diet,
          parsed.spiceLevel || null,
          parsed.tags,
          parsed.allergens,
          parsed.isAvailable,
          parsed.isVisible,
          parsed.status,
          sortOrder,
        ]
      );
      itemId = result.rows[0].id;
    }

    // Insert variants
    for (let i = 0; i < parsed.variants.length; i++) {
      const variant = parsed.variants[i];
      await db.query(
        `INSERT INTO public.item_variants (item_id, label, price, sort_order)
         VALUES ($1, $2, $3, $4)`,
        [itemId, variant.label, variant.price, i + 1]
      );
    }

    await db.query('COMMIT');

    await logAuditEvent({
      actorId: ctx.auth.userId,
      restaurantId: ctx.restaurant.id,
      action: parsed.id ? "update" : "create",
      entity: "item",
      entityId: itemId,
      diff: { name: parsed.name },
    });
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

export async function toggleItemAvailabilityAction(itemId: string, isAvailable: boolean) {
  const ctx = await requireAdminContext();
  const db = getDb();

  await db.query(
    `UPDATE public.items SET is_available = $1, updated_at = NOW() 
     WHERE id = $2 AND restaurant_id = $3`,
    [isAvailable, itemId, ctx.restaurant.id]
  );

  await logAuditEvent({
    actorId: ctx.auth.userId,
    restaurantId: ctx.restaurant.id,
    action: "update",
    entity: "item",
    entityId: itemId,
    diff: { is_available: isAvailable },
  });

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

export async function updateItemPriceAction(itemId: string, newPrice: number) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const db = getDb();

  await db.query(
    `UPDATE public.items SET base_price = $1, updated_at = NOW() 
     WHERE id = $2 AND restaurant_id = $3`,
    [newPrice, itemId, ctx.restaurant.id]
  );

  await logAuditEvent({
    actorId: ctx.auth.userId,
    restaurantId: ctx.restaurant.id,
    action: "update",
    entity: "item",
    entityId: itemId,
    diff: { base_price: newPrice },
  });

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

// Alias for compatibility
export const updateItemPriceInlineAction = updateItemPriceAction;

// Bulk actions on items
const bulkActionSchema = z.object({
  itemIds: z.array(z.string().uuid()),
  action: z.enum(["hide", "show", "move", "delete"]),
  categoryId: z.string().uuid().optional(),
});

export async function bulkItemsAction(input: z.infer<typeof bulkActionSchema>) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const parsed = bulkActionSchema.parse(input);
  const db = getDb();

  await db.query('BEGIN');
  try {
    switch (parsed.action) {
      case "hide":
        await db.query(
          `UPDATE public.items SET is_visible = false, updated_at = NOW() 
           WHERE id = ANY($1::uuid[]) AND restaurant_id = $2`,
          [parsed.itemIds, ctx.restaurant.id]
        );
        break;
      case "show":
        await db.query(
          `UPDATE public.items SET is_visible = true, updated_at = NOW() 
           WHERE id = ANY($1::uuid[]) AND restaurant_id = $2`,
          [parsed.itemIds, ctx.restaurant.id]
        );
        break;
      case "move":
        if (!parsed.categoryId) throw new Error("Category ID required for move");
        await db.query(
          `UPDATE public.items SET category_id = $1, updated_at = NOW() 
           WHERE id = ANY($2::uuid[]) AND restaurant_id = $3`,
          [parsed.categoryId, parsed.itemIds, ctx.restaurant.id]
        );
        break;
      case "delete":
        await db.query(
          `DELETE FROM public.items 
           WHERE id = ANY($1::uuid[]) AND restaurant_id = $2`,
          [parsed.itemIds, ctx.restaurant.id]
        );
        break;
    }
    await db.query('COMMIT');

    await logAuditEvent({
      actorId: ctx.auth.userId,
      restaurantId: ctx.restaurant.id,
      action: `bulk_${parsed.action}`,
      entity: "items",
      diff: { count: parsed.itemIds.length },
    });
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

export async function deleteItemAction(itemId: string) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const db = getDb();

  await db.query(
    `DELETE FROM public.items WHERE id = $1 AND restaurant_id = $2`,
    [itemId, ctx.restaurant.id]
  );

  await logAuditEvent({
    actorId: ctx.auth.userId,
    restaurantId: ctx.restaurant.id,
    action: "delete",
    entity: "item",
    entityId: itemId,
  });

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

export async function reorderItemsAction(categoryId: string, orderedIds: string[]) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const db = getDb();

  await db.query('BEGIN');
  try {
    for (let i = 0; i < orderedIds.length; i++) {
      await db.query(
        `UPDATE public.items SET sort_order = $1 
         WHERE id = $2 AND restaurant_id = $3 AND category_id = $4`,
        [i + 1, orderedIds[i], ctx.restaurant.id, categoryId]
      );
    }
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

// ============================================================================
// Offers CRUD
// ============================================================================
const offerSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1).max(120),
  description: z.string().max(300).optional().default(""),
  discountType: z.enum(["percent", "flat"]),
  discountValue: z.number().min(0),
  scope: z.enum(["all", "category", "items"]),
  targetIds: z.array(z.string().uuid()).default([]),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
});

export async function saveOfferAction(input: z.infer<typeof offerSchema>) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const parsed = offerSchema.parse(input);
  const db = getDb();

  await db.query('BEGIN');
  try {
    let offerId = parsed.id;

    if (offerId) {
      // Update offer
      await db.query(
        `UPDATE public.offers 
         SET title = $1, description = $2, discount_type = $3, discount_value = $4,
             scope = $5, starts_at = $6, ends_at = $7, is_active = $8, updated_at = NOW()
         WHERE id = $9 AND restaurant_id = $10`,
        [
          parsed.title,
          parsed.description || "",
          parsed.discountType,
          parsed.discountValue,
          parsed.scope,
          parsed.startsAt || null,
          parsed.endsAt || null,
          parsed.isActive,
          offerId,
          ctx.restaurant.id,
        ]
      );

      // Delete existing targets
      await db.query(`DELETE FROM public.offer_targets WHERE offer_id = $1`, [offerId]);
    } else {
      // Insert offer
      const result = await db.query(
        `INSERT INTO public.offers 
          (restaurant_id, title, description, discount_type, discount_value, scope, 
           starts_at, ends_at, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          ctx.restaurant.id,
          parsed.title,
          parsed.description || "",
          parsed.discountType,
          parsed.discountValue,
          parsed.scope,
          parsed.startsAt || null,
          parsed.endsAt || null,
          parsed.isActive,
        ]
      );
      offerId = result.rows[0].id;
    }

    // Insert targets
    if (parsed.scope === "category") {
      for (const categoryId of parsed.targetIds) {
        await db.query(
          `INSERT INTO public.offer_targets (offer_id, category_id) VALUES ($1, $2)`,
          [offerId, categoryId]
        );
      }
    } else if (parsed.scope === "items") {
      for (const itemId of parsed.targetIds) {
        await db.query(
          `INSERT INTO public.offer_targets (offer_id, item_id) VALUES ($1, $2)`,
          [offerId, itemId]
        );
      }
    }

    await db.query('COMMIT');

    await logAuditEvent({
      actorId: ctx.auth.userId,
      restaurantId: ctx.restaurant.id,
      action: parsed.id ? "update" : "create",
      entity: "offer",
      entityId: offerId,
      diff: { title: parsed.title },
    });
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

export async function deleteOfferAction(offerId: string) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const db = getDb();

  await db.query(
    `DELETE FROM public.offers WHERE id = $1 AND restaurant_id = $2`,
    [offerId, ctx.restaurant.id]
  );

  await logAuditEvent({
    actorId: ctx.auth.userId,
    restaurantId: ctx.restaurant.id,
    action: "delete",
    entity: "offer",
    entityId: offerId,
  });

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

// ============================================================================
// Daily Special
// ============================================================================
const dailySpecialSchema = z.object({
  itemId: z.string().uuid().nullable().optional(),
  title: z.string().min(1).max(120),
  description: z.string().max(300).optional().default(""),
  imageUrl: z.string().nullable().optional(),
  validDate: z.string().optional(),
  expiresAt: z.string().nullable().optional(),
});

export async function saveDailySpecialAction(input: z.infer<typeof dailySpecialSchema>) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const parsed = dailySpecialSchema.parse(input);
  const db = getDb();

  // Delete existing special for today
  await db.query(
    `DELETE FROM public.daily_specials 
     WHERE restaurant_id = $1 AND valid_date = CURRENT_DATE`,
    [ctx.restaurant.id]
  );

  // Insert new special - use CURRENT_DATE as SQL keyword if no validDate provided
  const validDateValue = parsed.validDate || new Date().toISOString().split('T')[0];
  const result = await db.query(
    `INSERT INTO public.daily_specials 
      (restaurant_id, item_id, title, description, image_url, valid_date, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [
      ctx.restaurant.id,
      parsed.itemId || null,
      parsed.title,
      parsed.description || "",
      parsed.imageUrl || null,
      validDateValue,
      parsed.expiresAt || null,
    ]
  );

  await logAuditEvent({
    actorId: ctx.auth.userId,
    restaurantId: ctx.restaurant.id,
    action: "create",
    entity: "daily_special",
    entityId: result.rows[0].id,
    diff: { title: parsed.title },
  });

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

export async function deleteDailySpecialAction(specialId: string) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const db = getDb();

  await db.query(
    `DELETE FROM public.daily_specials WHERE id = $1 AND restaurant_id = $2`,
    [specialId, ctx.restaurant.id]
  );

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

// Alias for compatibility
export const clearDailySpecialAction = deleteDailySpecialAction;

// Staff membership removal is restricted to the active restaurant.
export async function removeStaffMemberAction(userId: string) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const db = getDb();

  await db.query(
    `DELETE FROM public.restaurant_members 
     WHERE restaurant_id = $1 AND user_id = $2`,
    [ctx.restaurant.id, userId]
  );

  await logAuditEvent({
    actorId: ctx.auth.userId,
    restaurantId: ctx.restaurant.id,
    action: "remove_staff",
    entity: "restaurant_member",
    diff: { userId },
  });

  return { ok: true };
}

// Toggle offer active/inactive
export async function toggleOfferAction(offerId: string, isActive: boolean) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const db = getDb();

  await db.query(
    `UPDATE public.offers SET is_active = $1, updated_at = NOW() 
     WHERE id = $2 AND restaurant_id = $3`,
    [isActive, offerId, ctx.restaurant.id]
  );

  await logAuditEvent({
    actorId: ctx.auth.userId,
    restaurantId: ctx.restaurant.id,
    action: "toggle_offer",
    entity: "offer",
    entityId: offerId,
    diff: { is_active: isActive },
  });

  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}

// ============================================================================
// Restaurant Profile
// ============================================================================

// Helper to auto-prefix https:// if scheme is missing, and accept empty strings
const urlOrEmpty = z.preprocess(
  (val) => {
    if (typeof val !== "string" || val === "") return "";
    // If it looks like a URL without scheme, add https://
    if (!/^https?:\/\//i.test(val)) {
      return `https://${val}`;
    }
    return val;
  },
  z.string().url().or(z.literal(""))
);

const profileSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(600).optional(),
  cuisine: z.array(z.string()).default([]),
  address: z.string().max(300).optional(),
  city: z.string().max(60).optional(),
  phone: z.string().max(20).optional(),
  whatsapp: z.string().max(20).optional(),
  googleMapsUrl: urlOrEmpty.nullable().optional(),
  instagramUrl: urlOrEmpty.nullable().optional(),
  websiteUrl: urlOrEmpty.nullable().optional(),
  logoUrl: z.string().nullable().optional(),
  coverUrl: z.string().nullable().optional(),
  themeColor: z.string().optional(),
  themeFont: z.string().optional(),
});

export async function updateRestaurantProfileAction(input: z.infer<typeof profileSchema>) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  
  try {
    const parsed = profileSchema.parse(input);
    const db = getDb();

    const theme = {
      primary: parsed.themeColor || "#d97706",
      font: parsed.themeFont || "inter",
    };

    await db.query(
      `UPDATE public.restaurants 
       SET name = $1, description = $2, cuisine = $3, address = $4, city = $5,
           phone = $6, whatsapp = $7, google_maps_url = $8, instagram_url = $9,
           website_url = $10, logo_url = $11, cover_url = $12, theme = $13, updated_at = NOW()
       WHERE id = $14`,
      [
        parsed.name,
        parsed.description || "",
        parsed.cuisine,
        parsed.address || "",
        parsed.city || "",
        parsed.phone || "",
        parsed.whatsapp || "",
        parsed.googleMapsUrl || null,
        parsed.instagramUrl || null,
        parsed.websiteUrl || null,
        parsed.logoUrl || null,
        parsed.coverUrl || null,
        JSON.stringify(theme),
        ctx.restaurant.id,
      ]
    );

    await logAuditEvent({
      actorId: ctx.auth.userId,
      restaurantId: ctx.restaurant.id,
      action: "update",
      entity: "restaurant",
      entityId: ctx.restaurant.id,
      diff: { name: parsed.name },
    });

    await revalidateRestaurantCache(ctx.restaurant.id);
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const fieldErrors: Record<string, string> = {};
      error.issues.forEach((err) => {
        const field = err.path.join(".");
        fieldErrors[field] = err.message;
      });
      return { ok: false, errors: fieldErrors };
    }
    throw error;
  }
}

export async function removeRestaurantImageAction(input: {
  field: "logo" | "cover" | "dish";
  itemId?: string;
  key?: string;
}) {
  const ctx = await requireAdminContext();
  assertOwnerOrDev(ctx.effectiveRole);
  const db = getDb();
  let previous: string | null = null;
  if (input.field === "logo" || input.field === "cover") {
    const column = input.field === "logo" ? "logo_url" : "cover_url";
    const result = await db.query<{ value: string | null }>(
      `SELECT ${column} AS value FROM public.restaurants WHERE id = $1`,
      [ctx.restaurant.id]
    );
    previous = result.rows[0]?.value ?? null;
    await db.query(`UPDATE public.restaurants SET ${column} = NULL, updated_at = NOW() WHERE id = $1`, [ctx.restaurant.id]);
  } else {
    if (input.itemId) {
      const result = await db.query<{ value: string | null }>(
        `SELECT image_url AS value FROM public.menu_items WHERE id = $1 AND restaurant_id = $2`,
        [input.itemId, ctx.restaurant.id]
      );
      previous = result.rows[0]?.value ?? null;
      await db.query(
        `UPDATE public.menu_items SET image_url = NULL, updated_at = NOW() WHERE id = $1 AND restaurant_id = $2`,
        [input.itemId, ctx.restaurant.id]
      );
    } else {
      previous = input.key ?? null;
    }
  }
  const folder = input.field === "logo" ? "logos" : input.field === "cover" ? "covers" : "items";
  const keysToDelete = new Set([previous, input.key].filter((value): value is string => Boolean(value)));
  for (const value of keysToDelete) {
    let key = value;
    try {
      const url = new URL(value);
      const marker = "/restaurant-assets/";
      const index = url.pathname.indexOf(marker);
      if (index >= 0) key = decodeURIComponent(url.pathname.slice(index + marker.length));
    } catch {
      key = value.replace(/^restaurant-assets\//, "");
    }
    if (key.startsWith(`${ctx.restaurant.id}/${folder}/`)) await deleteRestaurantImage(key);
  }
  await revalidateRestaurantCache(ctx.restaurant.id);
  return { ok: true };
}
