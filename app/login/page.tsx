import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { Skeleton } from "@/components/ui/skeleton";

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center p-4 bg-zinc-50 dark:bg-zinc-950">
      <Suspense fallback={<Skeleton className="h-[420px] w-full max-w-md rounded-2xl" />}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
