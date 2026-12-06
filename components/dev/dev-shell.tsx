"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, LogOut, UserRoundCog } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { TapMenuLogo } from "@/components/branding/tapmenu-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

export function DevShell({
  userEmail,
  newAccessRequestCount,
  children,
}: {
  userEmail: string | null;
  newAccessRequestCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh flex flex-col bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-15 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/dev" className="flex items-center gap-2.5">
              <TapMenuLogo className="h-8 text-[#0a1a33] dark:text-white" />
              <span className="font-semibold text-sm text-zinc-500 dark:text-zinc-400 hidden sm:inline">
                Dev Console
              </span>
            </Link>
            <nav className="hidden sm:flex items-center gap-1">
              <Link
                href="/dev"
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium",
                  pathname === "/dev"
                    ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                    : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/60"
                )}
              >
                <LayoutGrid className="h-4 w-4" />
                Restaurants
              </Link>
              <Link
                href="/dev/access"
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium",
                  pathname.startsWith("/dev/access")
                    ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                    : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/60"
                )}
              >
                <UserRoundCog className="h-4 w-4" />
                Access
                {newAccessRequestCount > 0 && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-zinc-950">{newAccessRequestCount}</span>}
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3 text-xs text-zinc-500">
            <span className="hidden sm:inline truncate max-w-[200px]">
              {userEmail}
            </span>
            <ThemeToggle />
            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 px-2.5 py-1.5 font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl p-4 sm:p-6">
        {children}
      </main>
    </div>
  );
}
