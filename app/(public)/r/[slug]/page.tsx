import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { UtensilsCrossed } from "lucide-react";
import { MenuViewerRedesign } from "@/components/menu/menu-viewer-redesign";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getActiveRestaurantSlugs,
  getPublicMenuBySlug,
} from "@/lib/menu-data";
import { resolveAssetUrl } from "@/lib/asset-url";
import { EditorialMenu } from "@/components/menu/editorial/editorial-menu";
import { parseRestaurantTheme } from "@/lib/theme-schema";
import { ThemePreviewRuntime } from "@/components/menu/editorial/theme-preview-runtime";
import { SITE_CONFIG } from "@/lib/site-config";
import { OrderingExperience } from "@/components/orders/ordering-experience";

export async function generateStaticParams() {
  const slugs = await getActiveRestaurantSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;
  const res = await getPublicMenuBySlug(slug);
  const canonicalUrl = new URL(`/r/${encodeURIComponent(slug)}`, SITE_CONFIG.url).toString();

  if (res.kind !== "ok") {
    return {
      title: "Menu Unavailable",
      alternates: { canonical: canonicalUrl },
      openGraph: { url: canonicalUrl },
    };
  }

  const { restaurant } = res.data;
  const title = `${restaurant.name} — Digital Menu`;
  const description =
    restaurant.description ||
    `Browse the live digital menu, prices, and offers for ${restaurant.name}${
      restaurant.city ? ` in ${restaurant.city}` : ""
    }.`;
  const imageUrl = resolveAssetUrl(restaurant.cover_url || restaurant.logo_url) || "/og-image.png";
  const isDefaultImage = !restaurant.cover_url && !restaurant.logo_url;
  const shareImage = {
    url: imageUrl,
    alt: `${restaurant.name} digital menu`,
    ...(isDefaultImage ? { width: 1200, height: 630 } : {}),
  };

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      type: "website",
      url: canonicalUrl,
      images: [shareImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [shareImage],
    },
  };
}

function MenuSkeleton() {
  return (
    <div className="mx-auto max-w-2xl p-4 space-y-4">
      <Skeleton className="h-36 w-full rounded-2xl" />
      <Skeleton className="h-11 w-full rounded-xl" />
      <div className="flex gap-2">
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-28 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
      </div>
      <div className="space-y-3 pt-2">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
      </div>
    </div>
  );
}

async function MenuLoader({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ embedded?: string; preview?: string }>;
}) {
  const { slug } = await params;
  const { embedded, preview } = await searchParams;
  const isEmbedded = embedded === "true";
  
  const result = await getPublicMenuBySlug(slug);

  if (result.kind === "redirect") {
    redirect(`/r/${result.toSlug}`);
  }

  if (result.kind === "suspended") {
    return (
      <main className="min-h-dvh flex items-center justify-center p-6 bg-zinc-50 dark:bg-zinc-950">
        <div className="max-w-md text-center space-y-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 shadow-sm">
          <UtensilsCrossed className="h-10 w-10 mx-auto text-zinc-400" />
          <h1 className="text-xl font-bold">{result.name}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            This restaurant&apos;s digital menu is temporarily unavailable.
            Please ask your server for assistance.
          </p>
        </div>
      </main>
    );
  }

  if (result.kind === "not_found") {
    notFound();
  }

  const theme = parseRestaurantTheme(result.data.restaurant.theme);
  if (preview === "1") return <ThemePreviewRuntime data={result.data} isEmbedded={isEmbedded} />;
  if (theme.layout === "editorial") {
    const fontFiles = { anton: "anton", bebas_neue: "bebas-neue", oswald: "oswald", playfair: "playfair-display", dm_serif: "dm-serif-display", lora: "lora", inter: "inter", dm_sans: "dm-sans", plus_jakarta: "plus-jakarta-sans", manrope: "manrope" } as const;
    const fontFile = fontFiles[theme.fonts.display];
    return <OrderingExperience slug={slug} restaurantName={result.data.restaurant.name} menuItems={result.data.items} offers={result.data.offers} disabled={isEmbedded}>
      <link rel="preload" href={`/theme-fonts/${fontFile}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
      <EditorialMenu data={result.data} isEmbedded={isEmbedded} isPreview={preview === "1"} />
    </OrderingExperience>;
  }
  return <OrderingExperience slug={slug} restaurantName={result.data.restaurant.name} menuItems={result.data.items} offers={result.data.offers} disabled={isEmbedded}>
    <MenuViewerRedesign data={result.data} isEmbedded={isEmbedded} isPreview={preview === "1"} />
  </OrderingExperience>;
}

export default function PublicRestaurantMenuPage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ embedded?: string; preview?: string }>;
}) {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <MenuLoader params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
