import Link from "next/link";
import { SITE_CONFIG } from "@/lib/site-config";

export function ProductFamily() {
  const products = [
    {
      name: SITE_CONFIG.products.linkCard.name,
      description: SITE_CONFIG.products.linkCard.description,
      url: SITE_CONFIG.products.linkCard.url,
      gradient: "from-purple-800 to-pink-800",
    },
    {
      name: SITE_CONFIG.products.tapCard.name,
      description: SITE_CONFIG.products.tapCard.description,
      url: SITE_CONFIG.products.tapCard.url,
      gradient: "from-blue-900 to-cyan-800",
    },
    {
      name: SITE_CONFIG.products.tapMenu.name,
      description: SITE_CONFIG.products.tapMenu.description,
      url: SITE_CONFIG.products.tapMenu.url,
      gradient: "from-orange-800 to-red-800",
      isCurrent: true,
    },
  ];

  return (
    <section className="py-16 bg-platform-surface border-y border-platform-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <p className="text-base font-semibold text-platform-brand uppercase tracking-wide mb-2">
            Product Family
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-platform-text mb-3">
            More from{" "}
            <a
              href={SITE_CONFIG.products.vyapaar.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-platform-brand hover:underline"
            >
              Vyapaar
            </a>
          </h2>
          <p className="text-platform-text-muted max-w-2xl mx-auto">
            NFC + QR solutions for professionals, businesses, and restaurants
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {products.map((product) => (
            <a
              key={product.name}
              href={product.url}
              target={product.isCurrent ? undefined : "_blank"}
              rel={product.isCurrent ? undefined : "noopener noreferrer"}
              className={`group relative overflow-hidden rounded-2xl border border-platform-border bg-gradient-to-br ${product.gradient} p-6 text-white shadow-sm hover:scale-105 transition-transform ${
                product.isCurrent ? "ring-4 ring-vyapaar-gold ring-offset-2" : ""
              }`}
            >
              <div className="relative z-10">
                <h3 className="text-2xl font-bold mb-2">{product.name}</h3>
                <p className="text-[15px] text-white mb-4">{product.description}</p>
                {product.isCurrent && (
                  <span className="inline-block px-3 py-1 rounded-full bg-white/20 backdrop-blur text-[15px] font-medium">
                    You are here
                  </span>
                )}
                {!product.isCurrent && (
                  <span className="inline-flex items-center text-[15px] font-medium">
                    Learn more
                    <svg className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </span>
                )}
              </div>
              
              {/* Decorative circles */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
              <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full translate-y-1/2 -translate-x-1/2" />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
