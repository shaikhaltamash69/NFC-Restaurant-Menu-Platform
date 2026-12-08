import Link from "next/link";
import { TapMenuLogo } from "@/components/branding/tapmenu-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-dvh bg-white dark:bg-zinc-950">
      <div className="absolute right-4 top-4 z-20"><ThemeToggle /></div>
      <div className="relative hidden w-1/2 overflow-hidden bg-gradient-to-br from-[#0a1a33] via-[#0a2347] to-[#0a1a33] lg:flex">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(59,130,246,0.1),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_60%,rgba(245,158,11,0.08),transparent_50%)]" />
        <div className="relative z-10 flex w-full flex-col justify-between p-12 text-white">
          <Link href="/" className="inline-block"><TapMenuLogo className="h-10 text-white" /></Link>
          <div className="space-y-6">
            <h1 className="text-4xl font-bold leading-tight">Your menu,<br />one tap away.</h1>
            <p className="max-w-md text-lg text-blue-100">Professional restaurant management platform. NFC + QR digital menus with live updates and analytics.</p>
            <div className="flex flex-wrap gap-4 text-sm text-blue-200"><span>No app needed</span><span>Update anytime</span><span>Real-time analytics</span></div>
          </div>
          <Link href="/" className="text-sm text-blue-200/80 transition-colors hover:text-white">← Back to homepage</Link>
        </div>
      </div>
      <div className="relative flex flex-1 flex-col items-center justify-center p-6 pt-20 lg:p-12">
        <Link href="/" aria-label="Back to home" className="absolute left-4 top-4 inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800 lg:left-8 lg:top-6">
          ← Back to home
        </Link>
        <div className="w-full max-w-md space-y-8">
          <div className="mb-8 text-center lg:hidden"><Link href="/"><TapMenuLogo className="mx-auto h-10 text-[#0a1a33] dark:text-white" /></Link></div>
          {children}
        </div>
      </div>
    </main>
  );
}
