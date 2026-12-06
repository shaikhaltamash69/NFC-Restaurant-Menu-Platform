import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { Skeleton } from "@/components/ui/skeleton";
import { TapMenuLogo } from "@/components/branding/tapmenu-logo";
import { SITE_CONFIG } from "@/lib/site-config";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import Link from "next/link";

export default function LoginPage() {
  return (
    <main className="relative flex min-h-dvh bg-white dark:bg-zinc-950">
      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#0a1a33] via-[#0a2347] to-[#0a1a33] relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(59,130,246,0.1),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_60%,rgba(245,158,11,0.08),transparent_50%)]" />
        
        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div>
            <Link href="/" className="inline-block">
              <TapMenuLogo className="h-10 text-white" />
            </Link>
          </div>
          
          <div className="space-y-6">
            <h1 className="text-4xl font-bold leading-tight">
              Your menu,<br />one tap away.
            </h1>
            <p className="text-lg text-blue-100 max-w-md">
              Professional restaurant management platform. NFC + QR digital menus with live updates and analytics.
            </p>
            <div className="flex flex-wrap gap-4 text-sm text-blue-200">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                <span>No app needed</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                <span>Update anytime</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                <span>Real-time analytics</span>
              </div>
            </div>
          </div>
          
          <div className="text-sm text-blue-200/80">
            <Link href="/" className="hover:text-white transition-colors">
              ← Back to homepage
            </Link>
          </div>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md space-y-8">
          {/* Mobile Logo */}
          <div className="lg:hidden text-center mb-8">
            <Link href="/" className="inline-block">
              <TapMenuLogo className="h-10 mx-auto text-[#0a1a33] dark:text-white" />
            </Link>
          </div>

          <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-2xl" />}>
            <LoginForm />
          </Suspense>

          {/* New Restaurant CTA */}
          <div className="rounded-2xl bg-gradient-to-br from-blue-50 to-sky-50 dark:from-blue-950/20 dark:to-sky-950/20 border border-blue-200 dark:border-blue-800 p-6 text-center space-y-3">
            <h3 className="font-semibold text-zinc-900 dark:text-white">
              New restaurant?
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Get in touch with us on WhatsApp to request access and discuss pricing for your venue.
            </p>
            <a
              href={`${SITE_CONFIG.contact.whatsapp.link}?text=${encodeURIComponent("Hi! I'd like to request access to TapMenu for my restaurant.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-medium transition-colors"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
              </svg>
              Request Access on WhatsApp
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
