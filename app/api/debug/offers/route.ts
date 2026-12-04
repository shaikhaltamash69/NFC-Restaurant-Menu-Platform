import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

/**
 * Debug API to see which restaurants have active offers
 * Access: GET /api/debug/offers
 * 
 * This is a development/debugging endpoint to quickly check
 * which restaurants have offers and their details
 */
export async function GET() {
  try {
    const db = getDb();
    
    // Get all restaurants with their active offer count
    const result = await db.query(`
      SELECT 
        r.id,
        r.name,
        r.slug,
        r.status,
        COUNT(o.id) FILTER (WHERE o.is_active = true AND o.starts_at <= NOW() AND o.ends_at >= NOW()) as active_offers,
        COUNT(o.id) as total_offers,
        json_agg(
          json_build_object(
            'id', o.id,
            'title', o.title,
            'discount_type', o.discount_type,
            'discount_value', o.discount_value,
            'scope', o.scope,
            'is_active', o.is_active,
            'starts_at', o.starts_at,
            'ends_at', o.ends_at,
            'created_at', o.created_at
          ) ORDER BY o.created_at DESC
        ) FILTER (WHERE o.id IS NOT NULL) as offers
      FROM restaurants r
      LEFT JOIN offers o ON r.id = o.restaurant_id
      GROUP BY r.id, r.name, r.slug, r.status
      ORDER BY active_offers DESC, r.name ASC
    `);

    const data = result.rows.map((row: any) => ({
      ...row,
      active_offers: Number(row.active_offers),
      total_offers: Number(row.total_offers),
      offers: row.offers || [],
      menu_url: `/r/${row.slug}`,
      admin_offers_url: `/admin/offers`, // Note: Need to switch restaurant context first
    }));

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      summary: {
        total_restaurants: data.length,
        restaurants_with_active_offers: data.filter((r: any) => r.active_offers > 0).length,
        restaurants_without_offers: data.filter((r: any) => r.total_offers === 0).length,
      },
      restaurants: data,
    }, {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      }
    });
  } catch (error) {
    console.error("Error fetching offers debug data:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
