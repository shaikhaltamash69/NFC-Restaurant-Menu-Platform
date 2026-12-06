"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  ExternalLink,
  Home,
  LogOut,
  Percent,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { exitImpersonationAction } from "@/app/actions/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TapMenuLogo } from "@/components/branding/tapmenu-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";
import type { Restaurant, UserRole } from "@/types/database";

const NAV_ITEMS = [
  { href: "/admin", label: "Home", icon: Home },
  { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed },
  { href: "/admin/offers", label: "Offers", icon: Percent },
  { href: "/admin/profile", label: "Profile", icon: Store },
];

export function AdminShell({
  restaurant,
  effectiveRole,
  isImpersonating,
  userEmail,
  children,
}: {
  restaurant: Restaurant;
  effectiveRole: UserRole;
  isImpersonating: boolean;
  userEmail: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shrink-0">
        <div className="p-5 border-b border-zinc-100 dark:border-zinc-800">
          <div className="mb-4 flex items-center justify-between">
            <Link href="/admin" className="inline-block">
              <TapMenuLogo className="h-8 text-[#0a1a33] dark:text-white" />
            </Link>
            <ThemeToggle />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-base truncate">{restaurant.name}</span>
              <Badge variant={restaurant.status === "active" ? "success" : "accent"}>
                {restaurant.status}
              </Badge>
            </div>
            <p className="text-xs text-zinc-500 truncate">
              Role: <span className="capitalize font-medium">{effectiveRole}</span>
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
                  active
                    ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                    : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-100 dark:border-zinc-800 space-y-2.5">
          <a
            href={`/r/${restaurant.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View Live Menu
          </a>
          {isImpersonating && (
            <form action={exitImpersonationAction}>
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                className="w-full"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Dev Console
              </Button>
            </form>
          )}
          <div className="flex items-center justify-between pt-1 text-xs text-zinc-500">
            <span className="truncate pr-2">{userEmail ?? "Signed in"}</span>
            <form action={signOutAction}>
              <button
                type="submit"
                title="Sign out"
                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-8">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md px-4 h-14">
          <Link href="/admin" className="shrink-0">
            <TapMenuLogo className="h-7 text-[#0a1a33] dark:text-white" />
          </Link>
          <div className="min-w-0 flex-1 ml-3">
            <p className="font-bold text-sm truncate">{restaurant.name}</p>
            <p className="text-[11px] text-zinc-500 capitalize">
              {effectiveRole} {isImpersonating ? "(Dev View)" : ""}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`/r/${restaurant.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-700 px-2.5 py-1.5 text-xs font-medium"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Live
            </a>
            <ThemeToggle />
            <form action={signOutAction}>
              <button
                type="submit"
                aria-label="Sign out"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-700 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </header>

        {isImpersonating && (
          <div className="bg-amber-100 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-900 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
            <span>
              Developer impersonation active for <strong>{restaurant.name}</strong> (all
              actions audited).
            </span>
            <form action={exitImpersonationAction}>
              <button type="submit" className="underline font-semibold cursor-pointer">
                Exit
              </button>
            </form>
          </div>
        )}

        <main className="flex-1 mx-auto w-full max-w-5xl p-4 sm:p-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Admin navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md grid grid-cols-4 h-16"
      >
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 text-[11px] font-medium",
                active
                  ? "text-[var(--primary)]"
                  : "text-zinc-500 dark:text-zinc-400"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
