import { Suspense } from "react";
import { ProfileManager } from "@/components/admin/profile-manager";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminContext } from "@/lib/auth-context";
import { createClient } from "@/lib/supabase/server";
import type { AuditLog, RestaurantMember } from "@/types/database";

async function AdminProfileContent() {
  const ctx = await requireAdminContext();
  const supabase = await createClient();

  const [{ data: membersData }, { data: logsData }] = await Promise.all([
    supabase
      .from("restaurant_members")
      .select("*, profile:profiles(full_name)")
      .eq("restaurant_id", ctx.restaurant.id),
    supabase
      .from("audit_log")
      .select("*")
      .eq("restaurant_id", ctx.restaurant.id)
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  const members = (membersData ?? []) as Array<
    RestaurantMember & { profile?: { full_name: string | null } }
  >;

  return (
    <ProfileManager
      restaurant={ctx.restaurant}
      effectiveRole={ctx.effectiveRole}
      members={members}
      auditLogs={(logsData ?? []) as AuditLog[]}
    />
  );
}

export default function AdminProfilePage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <AdminProfileContent />
    </Suspense>
  );
}
