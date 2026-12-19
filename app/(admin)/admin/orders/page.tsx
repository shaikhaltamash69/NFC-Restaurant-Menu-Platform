import { redirect } from "next/navigation";
import { requireAdminContext } from "@/lib/auth-context";
import { KitchenBoard } from "@/components/orders/kitchen-board";

export default async function OrdersPage() {
  const context = await requireAdminContext();
  if (context.effectiveRole !== "owner" && context.effectiveRole !== "staff" && context.effectiveRole !== "developer") redirect("/unauthorized");
  return <KitchenBoard restaurantId={context.restaurant.id} restaurantName={context.restaurant.name} role={context.effectiveRole} />;
}
