import type { Metadata } from "next";
import { OrderTracking } from "@/components/orders/order-tracking";

export const metadata: Metadata = {
  title: "Order status | TapMenu",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function OrderTrackingPage({ params }: { params: Promise<{ slug: string; token: string }> }) {
  const { slug, token } = await params;
  return <OrderTracking slug={slug} token={token} />;
}
