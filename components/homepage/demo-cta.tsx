import Link from "next/link";
import { SITE_CONFIG } from "@/lib/site-config";
import { QuoteButton } from "@/components/homepage/quote-button";

export function DemoCTA() {
  return (
    <section id="demo" className="py-20 vyapaar-gradient relative overflow-hidden">
      {/* Decorative elements */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-1/2 left-1/4 w-64 h-64 bg-vyapaar-gold rounded-full blur-3xl" />
        <div className="absolute top-1/2 right-1/4 w-64 h-64 bg-vyapaar-blue rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-6">
          See it in action
        </h2>
        <p className="text-xl text-white/80 mb-10 max-w-2xl mx-auto">
          Try our live demo menu. This is exactly what your guests will see when they tap.
        </p>

        <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link
            href={`/r/${SITE_CONFIG.demo.slug}`}
            className="inline-flex min-h-11 items-center justify-center rounded-full gold-gradient px-10 py-5 text-xl font-bold text-vyapaar-navy shadow-2xl transition-all hover:shadow-vyapaar-gold/50 hover:scale-105"
          >
            Open live demo
            <svg className="ml-3 h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </Link>
          <QuoteButton className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/70 px-8 py-5 text-lg font-semibold text-white hover:bg-white/10">Get a quote</QuoteButton>
        </div>

        <p className="mt-6 text-base text-white/80">
          Full menu · Live offers · Dark mode · Multi-language
        </p>
      </div>
    </section>
  );
}
