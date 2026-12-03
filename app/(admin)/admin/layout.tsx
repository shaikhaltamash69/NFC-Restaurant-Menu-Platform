import { Suspense } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminContext } from "@/lib/auth-context";

async function AdminLayoutGate({ children }: { children: React.ReactNode }) {
  const ctx = await requireAdminContext();

  return (
    <AdminShell
      restaurant={ctx.restaurant}
      effectiveRole={ctx.effectiveRole}
      isImpersonating={ctx.isImpersonating}
      userEmail={ctx.auth.email}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh p-6 space-y-4">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      }
    >
      <AdminLayoutGate>{children}</AdminLayoutGate>
    </Suspense>
  );
}
