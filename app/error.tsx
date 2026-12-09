"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, Home, RefreshCw } from "lucide-react";
import { TapMenuLogo } from "@/components/branding/tapmenu-logo";
import { Button } from "@/components/ui/button";
import { getWhatsAppLink } from "@/lib/site-config";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log error to monitoring service in production
    console.error("Error boundary caught:", error);
  }, [error]);

  return (
    <main className="min-h-dvh flex items-center justify-center p-6 bg-gradient-to-br from-zinc-50 to-red-50/20 dark:from-zinc-950 dark:to-red-950/10">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="space-y-4">
          <Link href="/" className="inline-block">
            <TapMenuLogo className="h-10 mx-auto text-[#0a1a33] dark:text-white" />
          </Link>
          
          <div className="flex items-center justify-center">
            <div className="flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 text-white">
              <AlertCircle className="h-10 w-10" />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">
            Something went wrong
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
            We encountered an unexpected error. This has been logged and we'll look into it.
            Try refreshing the page or return to the homepage.
          </p>
          {error.digest && (
            <p className="text-xs text-zinc-400 dark:text-zinc-500 font-mono">
              Error ID: {error.digest}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Button
            onClick={reset}
            size="lg"
            className="gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Try Again
          </Button>
          <Link href="/">
            <Button size="lg" variant="outline" className="gap-2">
              <Home className="h-4 w-4" />
              Back to Homepage
            </Button>
          </Link>
        </div>

        <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800 text-sm text-zinc-500 dark:text-zinc-400">
          <p>
            Still having issues?{" "}
            <a
              href={getWhatsAppLink("Hi! I encountered an error on TapMenu.")}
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
