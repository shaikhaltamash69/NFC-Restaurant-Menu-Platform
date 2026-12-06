import Link from "next/link";
import { SITE_CONFIG } from "@/lib/site-config";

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

        <Link
          href={`/r/${SITE_CONFIG.demo.slug}`}
          className="inline-flex items-center justify-center px-10 py-5 rounded-full gold-gradient text-vyapaar-navy font-bold text-xl shadow-2xl hover:shadow-vyapaar-gold/50 hover:scale-105 transition-all"
        >
          Open live demo
          <svg className="w-6 h-6 ml-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </Link>

        <p className="mt-6 text-base text-white/80">
          Full menu · Live offers · Dark mode · Multi-language
        </p>
      </div>
    </section>
  );
}
