import Link from "next/link";
import { TapMenuLogo, TapRipple } from "@/components/branding/tapmenu-logo";
import { SITE_CONFIG, getWhatsAppLink, WHATSAPP_MESSAGES } from "@/lib/site-config";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden vyapaar-gradient py-20 lg:py-32">
      {/* Background decoration */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-0 right-0 w-96 h-96 bg-vyapaar-blue rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-vyapaar-gold rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="lg:grid lg:grid-cols-2 lg:gap-16 items-center">
          {/* Left: Content */}
          <div className="text-center lg:text-left space-y-8">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white mb-6 leading-tight">
              Your menu,
              <br />
              <span className="text-vyapaar-gold-light">one tap away.</span>
            </h1>
            
            <p className="text-xl text-white/80 max-w-2xl mx-auto lg:mx-0">
              NFC + QR digital menus for restaurants. No app needed.
              <br />
              Update prices and offers anytime without reprinting.
            </p>

            {/* Trust chips */}
            <div className="flex flex-wrap justify-center lg:justify-start gap-4">
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur border border-white/20">
                <svg className="w-5 h-5 text-vyapaar-gold-light" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-base text-white font-medium">No app needed</span>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur border border-white/20">
                <svg className="w-5 h-5 text-vyapaar-gold-light" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                </svg>
                <span className="text-base text-white font-medium">QR backup</span>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur border border-white/20">
                <svg className="w-5 h-5 text-vyapaar-gold-light" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                <span className="text-base text-white font-medium">Edit anytime</span>
              </div>
            </div>

            {/* Phone mockup - Mobile only, shown BEFORE CTAs */}
            <div className="lg:hidden flex justify-center py-8">
              <div className="relative w-64 sm:w-72">
                {/* Phone frame */}
                <div className="relative bg-black rounded-[2.5rem] p-3 shadow-2xl border-4 border-gray-900">
                  {/* Notch */}
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-black rounded-b-3xl z-10" />
                  
                  {/* Screen */}
                  <div className="relative bg-white dark:bg-zinc-900 rounded-[1.75rem] overflow-hidden" style={{ aspectRatio: "9/19.5" }}>
                    <iframe
                      src={`/r/${SITE_CONFIG.demo.slug}?embedded=true`}
                      className="w-full h-full border-0"
                      title="TapMenu demo menu preview"
                      loading="lazy"
                      sandbox="allow-scripts allow-same-origin allow-popups"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
              <Link
                href={`/r/${SITE_CONFIG.demo.slug}`}
                className="inline-flex items-center justify-center px-8 py-4 rounded-full gold-gradient text-vyapaar-navy font-bold text-lg shadow-lg hover:shadow-xl hover:scale-105 transition-all"
              >
                See live demo
                <svg className="w-5 h-5 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </Link>
              <a
                href={getWhatsAppLink(WHATSAPP_MESSAGES.getQuote)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center px-8 py-4 rounded-full bg-white/90 dark:bg-white/10 backdrop-blur border-2 border-white dark:border-white/30 text-vyapaar-navy dark:text-white font-bold text-lg hover:bg-white dark:hover:bg-white/20 transition-all shadow-md dark:shadow-none"
              >
                Get a quote
                <svg className="w-5 h-5 ml-2" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
              </a>
            </div>
          </div>

          {/* Right: Phone mockup - Desktop only */}
          <div className="hidden lg:flex relative justify-center">
            <div className="relative w-80">
              {/* Phone frame */}
              <div className="relative bg-black rounded-[3rem] p-4 shadow-2xl border-8 border-gray-900">
                {/* Notch */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-7 bg-black rounded-b-3xl z-10" />
                
                {/* Screen */}
                <div className="relative bg-white dark:bg-zinc-900 rounded-[2rem] overflow-hidden" style={{ aspectRatio: "9/19.5" }}>
                  <iframe
                    src={`/r/${SITE_CONFIG.demo.slug}?embedded=true`}
                    className="w-full h-full border-0"
                    title="TapMenu demo menu preview"
                    loading="lazy"
                    sandbox="allow-scripts allow-same-origin allow-popups"
                  />
                </div>
              </div>

              {/* NFC stand with tap ripple */}
              <div className="absolute -bottom-8 -left-8 flex items-center justify-center">
                <div className="relative">
                  {/* Stand with glow effect */}
                  <div className="relative w-24 h-32 bg-gradient-to-br from-gray-800 to-gray-900 rounded-lg shadow-2xl border-2 border-vyapaar-gold/30 flex items-center justify-center">
                    {/* Subtle glow */}
                    <div className="absolute inset-0 bg-vyapaar-gold/5 rounded-lg blur-sm"></div>
                    <TapMenuLogo iconOnly size="lg" className="relative z-10 text-white drop-shadow-lg" />
                  </div>
                  
                  {/* Animated tap ripple - Larger and more visible */}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 scale-125">
                    <TapRipple className="text-vyapaar-gold drop-shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
