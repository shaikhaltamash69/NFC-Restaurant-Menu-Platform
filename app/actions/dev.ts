"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAuditEvent } from "../../lib/audit";
import { getDb } from "../../lib/db";
import { auth } from "../../lib/auth/server";
import { revalidateRestaurantCache } from "../../lib/auth-context";
import { slugify } from "../../lib/utils";
import { countUnpricedExtractedItems, requiresUnpricedConfirmation } from "../../lib/menu-price-safety";
import { createOwnerInvite } from "../../lib/invites";
import { buildInviteMailtoLink, buildInviteWhatsAppLink, type RequestContact } from "../../lib/access-request-links";
import type { RestaurantStatus } from "../../types/database";
import { restaurantThemeSchema } from "@/lib/theme-schema";

const IMPERSONATE_COOKIE = "admin_impersonate_restaurant";

export async function updateRestaurantThemeAction(restaurantId: string, input: unknown) {
  const actor = await requireDeveloperContext();
  const theme = restaurantThemeSchema.parse(input);
  const db = getDb();
  const result = await db.query(
    `UPDATE public.restaurants SET theme = $1::jsonb, updated_at = NOW() WHERE id = $2 RETURNING slug`,
    [JSON.stringify(theme), restaurantId],
  );
  if (!result.rows.length) throw new Error("Restaurant not found");
  await logAuditEvent({ actorId: actor.userId, restaurantId, action: "update_theme", entity: "restaurant", entityId: restaurantId, diff: { layout: theme.layout, preset: theme.preset } });
  await revalidateRestaurantCache(restaurantId);
  revalidatePath(`/r/${result.rows[0].slug}`);
  return { ok: true };
}

async function requireDeveloperContext() {
  const { data: session } = await auth.getSession();
  
  if (!session?.user) {
    redirect("/login");
  }

  const db = getDb();
  const result = await db.query(
    `SELECT id, email, role FROM public.profiles WHERE id = $1`,
    [session.user.id]
  );

  if (result.rows.length === 0 || result.rows[0].role !== "developer") {
    redirect("/unauthorized?reason=dev-only");
  }

  return {
    userId: result.rows[0].id,
    email: result.rows[0].email,
  };
}

const createRestaurantSchema = z.object({
  name: z.string().min(2).max(140),
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers, and hyphens"),
  city: z.string().max(100).optional().default(""),
  cuisineText: z.string().max(250).optional().default(""),
  ownerEmail: z.string().email().optional().or(z.literal("")),
  status: z.enum(["draft", "active", "suspended"]).default("draft"),
});

export async function createRestaurantAction(
  input: z.infer<typeof createRestaurantSchema>
) {
  const authContext = await requireDeveloperContext();
  const parsed = createRestaurantSchema.parse({
    ...input,
    slug: slugify(input.slug || input.name),
  });

  const db = getDb();
  const cuisine = parsed.cuisineText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const client = await db.connect();
  let restaurant: { id: string; slug: string };
  let ownerInvite: { id: string; link: string } | null = null;
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `INSERT INTO public.restaurants
        (name, slug, city, cuisine, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, slug`,
      [
        parsed.name.trim(),
        parsed.slug,
        parsed.city.trim() || null,
        cuisine,
        parsed.status,
        authContext.userId,
      ]
    );

    restaurant = result.rows[0] as { id: string; slug: string };

    if (parsed.ownerEmail) {
      const email = parsed.ownerEmail.trim().toLowerCase();
      const userResult = await client.query(
        `SELECT id FROM public.profiles WHERE email = $1`,
        [email]
      );

      if (userResult.rows.length > 0) {
        await client.query(
          `INSERT INTO public.restaurant_members (restaurant_id, user_id, member_role)
           VALUES ($1, $2, 'owner')
           ON CONFLICT (restaurant_id, user_id) DO NOTHING`,
          [restaurant.id, userResult.rows[0].id]
        );
      } else {
        ownerInvite = await createOwnerInvite(client, {
          email,
          restaurantId: restaurant.id,
          actorId: authContext.userId,
        });
      }
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.release();
  }

  await logAuditEvent({
    actorId: authContext.userId,
    restaurantId: restaurant.id,
    action: "create_restaurant",
    entity: "restaurant",
    entityId: restaurant.id,
    diff: { slug: parsed.slug, ownerEmail: parsed.ownerEmail || null },
  });

  if (!ownerInvite || !parsed.ownerEmail) {
    return { ok: true, id: restaurant.id, slug: restaurant.slug };
  }

  const contact: RequestContact = {
    name: parsed.ownerEmail,
    email: parsed.ownerEmail.trim().toLowerCase(),
    restaurantName: parsed.name.trim(),
    city: parsed.city.trim() || null,
  };
  return {
    ok: true,
    id: restaurant.id,
    slug: restaurant.slug,
    inviteEmail: contact.email,
    inviteLink: ownerInvite.link,
    whatsappLink: buildInviteWhatsAppLink("", contact, ownerInvite.link),
    mailtoLink: buildInviteMailtoLink(contact, ownerInvite.link),
  };
}

export async function updateRestaurantStatusAction(
  restaurantId: string,
  status: RestaurantStatus
) {
  const authContext = await requireDeveloperContext();
  const db = getDb();

  const result = await db.query(
    `UPDATE public.restaurants SET status = $1, updated_at = NOW() 
     WHERE id = $2 
     RETURNING slug`,
    [status, restaurantId]
  );

  if (result.rows.length === 0) {
    throw new Error("Restaurant not found");
  }

  await logAuditEvent({
    actorId: authContext.userId,
    restaurantId,
    action: "update_status",
    entity: "restaurant",
    entityId: restaurantId,
    diff: { status },
  });

  await revalidateRestaurantCache(restaurantId);
  return { ok: true };
}

export async function updateRestaurantSlugAction(
  restaurantId: string,
  newSlugRaw: string
) {
  const authContext = await requireDeveloperContext();
  const newSlug = slugify(newSlugRaw);
  if (!newSlug) throw new Error("Invalid slug");

  const db = getDb();

  // Get old slug
  const oldResult = await db.query(
    `SELECT slug FROM public.restaurants WHERE id = $1`,
    [restaurantId]
  );

  if (oldResult.rows.length === 0) {
    throw new Error("Restaurant not found");
  }

  const oldSlug = oldResult.rows[0].slug;

  // Update slug
  await db.query(
    `UPDATE public.restaurants SET slug = $1, updated_at = NOW() WHERE id = $2`,
    [newSlug, restaurantId]
  );

  // Create redirect from old slug
  if (oldSlug !== newSlug) {
    await db.query(
      `INSERT INTO public.slug_redirects (old_slug, new_slug) 
       VALUES ($1, $2)
       ON CONFLICT (old_slug) DO UPDATE SET new_slug = $2`,
      [oldSlug, newSlug]
    );
  }

  await logAuditEvent({
    actorId: authContext.userId,
    restaurantId,
    action: "update_slug",
    entity: "restaurant",
    entityId: restaurantId,
    diff: { oldSlug, newSlug },
  });

  await revalidateRestaurantCache(restaurantId);
  return { ok: true, slug: newSlug };
}

export async function deleteRestaurantAction(restaurantId: string) {
  const authContext = await requireDeveloperContext();
  const db = getDb();

  await db.query(
    `DELETE FROM public.restaurants WHERE id = $1`,
    [restaurantId]
  );

  await logAuditEvent({
    actorId: authContext.userId,
    restaurantId,
    action: "delete_restaurant",
    entity: "restaurant",
    entityId: restaurantId,
  });

  return { ok: true };
}

export async function impersonateRestaurantAction(restaurantId: string) {
  const authContext = await requireDeveloperContext();
  const cookieStore = await cookies();

  // Verify restaurant exists
  const db = getDb();
  const result = await db.query(
    `SELECT id, name FROM public.restaurants WHERE id = $1`,
    [restaurantId]
  );

  if (result.rows.length === 0) {
    throw new Error("Restaurant not found");
  }

  // Set impersonation cookie
  cookieStore.set(IMPERSONATE_COOKIE, restaurantId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24, // 24 hours
  });

  await logAuditEvent({
    actorId: authContext.userId,
    restaurantId,
    action: "impersonate_start",
    entity: "restaurant",
    entityId: restaurantId,
  });

  redirect("/admin");
}

export async function inviteStaffAction(restaurantId: string, email: string, memberRole: "owner" | "staff") {
  const authContext = await requireDeveloperContext();
  const db = getDb();

  // Check if user exists
  const userResult = await db.query(
    `SELECT id, role FROM public.profiles WHERE email = $1`,
    [email.toLowerCase().trim()]
  );

  if (userResult.rows.length === 0) {
    // User doesn't exist yet - they need to sign up first
    return { 
      ok: false, 
      error: "User must sign up at /login first. Share this link with them." 
    };
  }

  const userId = userResult.rows[0].id;

  // Add to restaurant
  await db.query(
    `INSERT INTO public.restaurant_members (restaurant_id, user_id, member_role)
     VALUES ($1, $2, $3)
     ON CONFLICT (restaurant_id, user_id) 
     DO UPDATE SET member_role = $3`,
    [restaurantId, userId, memberRole]
  );

  await logAuditEvent({
    actorId: authContext.userId,
    restaurantId,
    action: "invite_staff",
    entity: "restaurant_member",
    diff: { email, memberRole },
  });

  return { ok: true };
}

export async function removeStaffAction(restaurantId: string, userId: string) {
  const authContext = await requireDeveloperContext();
  const db = getDb();

  await db.query(
    `DELETE FROM public.restaurant_members 
     WHERE restaurant_id = $1 AND user_id = $2`,
    [restaurantId, userId]
  );

  await logAuditEvent({
    actorId: authContext.userId,
    restaurantId,
    action: "remove_staff",
    entity: "restaurant_member",
    diff: { userId },
  });

  return { ok: true };
}

// Menu import from extraction
export async function importExtractedMenuAction(
  restaurantId: string,
  extractedData: any,
  confirmUnpricedItems = false
) {
  const authContext = await requireDeveloperContext();
  const db = getDb();
  const zeroPriceCount = countUnpricedExtractedItems(extractedData);
  if (requiresUnpricedConfirmation(zeroPriceCount, confirmUnpricedItems)) {
    return { ok: false, confirmationRequired: true, zeroPriceCount };
  }

  await db.query('BEGIN');
  try {
    // Import categories and items
    // This is a simplified version - full implementation would handle the complete extracted data structure
    
    for (const category of extractedData.categories || []) {
      const catResult = await db.query(
        `INSERT INTO public.categories (restaurant_id, name, sort_order)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [restaurantId, category.name, category.order || 0]
      );
      
      const categoryId = catResult.rows[0].id;
      
      for (const item of category.items || []) {
        await db.query(
          `INSERT INTO public.items 
            (restaurant_id, category_id, name, description, base_price, diet, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'draft')`,
          [
            restaurantId,
            categoryId,
            item.name,
            item.description || "",
            item.price || 0,
            item.diet || "veg",
          ]
        );
      }
    }

    await db.query('COMMIT');

    await logAuditEvent({
      actorId: authContext.userId,
      restaurantId,
      action: "import_menu",
      entity: "menu",
      diff: { categoriesCount: extractedData.categories?.length || 0 },
    });

    return { ok: true };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}

// Aliases for compatibility
export const importMenuDraftsAction = importExtractedMenuAction;

export async function publishDraftItemsAction(restaurantId: string, confirmUnpricedItems = false) {
  const authContext = await requireDeveloperContext();
  const db = getDb();

  const zeroPriceResult = await db.query(
    `SELECT COUNT(*)::int AS count FROM public.items
     WHERE restaurant_id = $1 AND status = 'draft'
       AND (base_price IS NULL OR base_price = 0)`,
    [restaurantId]
  );
  const zeroPriceCount = Number(zeroPriceResult.rows[0]?.count ?? 0);
  if (requiresUnpricedConfirmation(zeroPriceCount, confirmUnpricedItems)) {
    return { ok: false, confirmationRequired: true, zeroPriceCount };
  }

  await db.query(
    `UPDATE public.items SET status = 'published', updated_at = NOW() 
     WHERE restaurant_id = $1 AND status = 'draft'`,
    [restaurantId]
  );

  // Update restaurant status to active if it's draft
  await db.query(
    `UPDATE public.restaurants SET status = 'active', updated_at = NOW() 
     WHERE id = $1 AND status = 'draft'`,
    [restaurantId]
  );

  await logAuditEvent({
    actorId: authContext.userId,
    restaurantId,
    action: "publish_drafts",
    entity: "items",
  });

  await revalidateRestaurantCache(restaurantId);
  
  // Revalidate the layout to regenerate static params
  revalidatePath("/", "layout");
  
  return { ok: true };
}
