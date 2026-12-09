import { getWhatsAppLink } from "@/lib/site-config";
import Link from "next/link";
import { Home, Search } from "lucide-react";
import { TapMenuLogo } from "@/components/branding/tapmenu-logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="min-h-dvh flex items-center justify-center p-6 bg-gradient-to-br from-zinc-50 to-blue-50/30 dark:from-zinc-950 dark:to-blue-950/10">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="space-y-4">
          <Link href="/" className="inline-block">
            <TapMenuLogo className="h-10 mx-auto text-[#0a1a33] dark:text-white" />
          </Link>
          
          <div className="flex items-center justify-center gap-3">
            <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0a1a33] to-[#3b82f6] text-white text-2xl font-bold">
              404
            </div>
            <Search className="h-8 w-8 text-zinc-300 dark:text-zinc-700" />
          </div>
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">
            Page not found
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
            The page you're looking for doesn't exist or has been moved. 
            Check the URL or return to the homepage.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link href="/">
            <Button size="lg" className="gap-2">
              <Home className="h-4 w-4" />
              Back to Homepage
            </Button>
          </Link>
          <Link href="/login">
            <Button size="lg" variant="outline">
              Owner Login
            </Button>
          </Link>
        </div>

        <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800 text-sm text-zinc-500 dark:text-zinc-400">
          <p>
            Need help?{" "}
            <a
              href={getWhatsAppLink("Hi! I need help with TapMenu.")}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#0a1a33] dark:text-blue-400 hover:underline"
            >
              Contact support
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}
