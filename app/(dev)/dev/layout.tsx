import { Suspense } from "react";
import { DevShell } from "@/components/dev/dev-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { requireDeveloperContext } from "@/lib/auth-context";
import { getDb } from "@/lib/db";

export const instant = false;

async function DevLayoutGate({ children }: { children: React.ReactNode }) {
  const auth = await requireDeveloperContext();
  const count = await getDb().query(`SELECT count(*)::int AS count FROM public.access_requests WHERE status = 'new'`);
  return <DevShell userEmail={auth.email} newAccessRequestCount={Number(count.rows[0]?.count ?? 0)}>{children}</DevShell>;
}

export default function DevLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh p-6 space-y-4">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      }
    >
      <DevLayoutGate>{children}</DevLayoutGate>
    </Suspense>
  );
}
