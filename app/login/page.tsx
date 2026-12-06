import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthLayout } from "@/components/auth/auth-layout";
import Link from "next/link";

export default function LoginPage() {
  return (
    <AuthLayout>
      <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-2xl" />}><LoginForm /></Suspense>
      <div className="space-y-3 rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-sky-50 p-6 text-center dark:border-blue-800 dark:from-blue-950/20 dark:to-sky-950/20">
        <h3 className="font-semibold text-zinc-900 dark:text-white">New restaurant?</h3>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Tell us about your restaurant and our team will get back to you.</p>
        <Link href="/request-access" className="inline-flex items-center rounded-xl bg-green-600 px-5 py-2.5 font-medium text-white transition-colors hover:bg-green-700">Request access</Link>
      </div>
    </AuthLayout>
  );
}
