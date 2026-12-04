import { Suspense } from "react";
import { ProfileManager } from "@/components/admin/profile-manager";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminContext } from "@/lib/auth-context";
import { getDb } from "@/lib/db";
import type { AuditLog, RestaurantMember } from "@/types/database";

async function AdminProfileContent() {
  const ctx = await requireAdminContext();
  const db = getDb();

  const [membersResult, logsResult] = await Promise.all([
    db.query(
      `SELECT rm.*, p.full_name
       FROM public.restaurant_members rm
       LEFT JOIN public.profiles p ON p.id = rm.user_id
       WHERE rm.restaurant_id = $1
       ORDER BY rm.created_at DESC`,
      [ctx.restaurant.id]
    ),
    db.query(
      `SELECT *
       FROM public.audit_log
       WHERE restaurant_id = $1
       ORDER BY created_at DESC
       LIMIT 15`,
      [ctx.restaurant.id]
    ),
  ]);

  const members = membersResult.rows.map((row: any) => ({
    ...row,
    profile: { full_name: row.full_name },
  }));

  return (
    <ProfileManager
      restaurant={ctx.restaurant}
      effectiveRole={ctx.effectiveRole}
      members={members}
      auditLogs={logsResult.rows as AuditLog[]}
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
