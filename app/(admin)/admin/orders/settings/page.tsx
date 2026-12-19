import { redirect } from "next/navigation";
import { requireAdminContext } from "@/lib/auth-context";
import { OrderingSettings } from "@/components/orders/ordering-settings";

export default async function OrderingSettingsPage() {
  const context = await requireAdminContext();
  if (context.effectiveRole !== "owner" && context.effectiveRole !== "developer") redirect("/unauthorized");
  return <OrderingSettings restaurantId={context.restaurant.id} restaurantName={context.restaurant.name} />;
}
