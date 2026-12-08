import { notFound } from "next/navigation";
import { ThemeStudio } from "@/components/dev/theme-studio";
import { requireDeveloperContext } from "@/lib/auth-context";
import { getDb } from "@/lib/db";
import { parseRestaurantTheme } from "@/lib/theme-schema";
import type { Restaurant } from "@/types/database";

export default async function RestaurantThemeStudioPage(props: { params: Promise<{ id: string }> }) {
  await requireDeveloperContext();
  const { id } = await props.params;
  const result = await getDb().query(`SELECT * FROM public.restaurants WHERE id = $1 LIMIT 1`, [id]);
  if (!result.rows[0]) notFound();
  const restaurant = result.rows[0] as Restaurant;
  return <ThemeStudio restaurant={restaurant} initialTheme={parseRestaurantTheme(restaurant.theme)} />;
}
