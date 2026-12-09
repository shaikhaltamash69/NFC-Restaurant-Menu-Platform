import Link from "next/link";
import type { Metadata } from "next";
import { Shield, ArrowLeft } from "lucide-react";
import { TapMenuLogo } from "@/components/branding/tapmenu-logo";
import { SITE_CONFIG, getWhatsAppLink } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Privacy Policy — TapMenu by Vyapaar",
  description: "How we collect, use, and protect your information when you use TapMenu digital menu services.",
  alternates: { canonical: "/privacy" },
  robots: SITE_CONFIG.legal.reviewed ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: {
    title: "Privacy Policy — TapMenu by Vyapaar",
    description: "How we collect, use, and protect your information when you use TapMenu digital menu services.",
    url: "/privacy",
    type: "website",
    siteName: SITE_CONFIG.name,
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "TapMenu by Vyapaar" }],
  },
};

export default function PrivacyPage() {
  const lastUpdated = SITE_CONFIG.legal.lastUpdated;

  return (
    <main className="min-h-dvh bg-white dark:bg-zinc-950">
      {/* TODO: This is a draft template. Replace with Vyapaar's actual privacy policy adapted for TapMenu. Requires legal review before production deployment. */}
      {/* Header */}
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <Link href="/" className="inline-block">
            <TapMenuLogo className="h-8 text-[#0a1a33] dark:text-white" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-[#0a1a33] dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>
      </header>

      {/* Content */}
      <article className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-12">
        {/* Hero */}
        <div className="space-y-4 text-center">
          <div className="flex items-center justify-center">
            <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0a1a33] to-[#3b82f6] text-white">
              <Shield className="h-8 w-8" />
            </div>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-zinc-900 dark:text-white">
            Privacy Policy
          </h1>
          <p className="text-lg text-zinc-600 dark:text-zinc-400">
            Last updated: {lastUpdated}
          </p>
        </div>

        {/* Legal Content */}
        <div className="prose prose-zinc dark:prose-invert max-w-none space-y-8">
          
          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Introduction</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              TapMenu (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) is a product of Vyapaar. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our digital menu platform and services.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Information We Collect</h2>
            <div className="space-y-3">
              <h3 className="text-xl font-semibold text-zinc-900 dark:text-white">Restaurant Owners & Staff</h3>
              <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
                <li>Account information (name, email, phone number)</li>
                <li>Restaurant details (name, address, menu data, pricing, images)</li>
                <li>Usage data (dashboard activity, feature usage, login times)</li>
              </ul>

              <h3 className="text-xl font-semibold text-zinc-900 dark:text-white mt-6">Menu Viewers (Guests)</h3>
              <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
                <li>Device information (browser type, operating system)</li>
                <li>Anonymous usage data (pages viewed, time spent, tap/scan source)</li>
                <li>No personal identification data is collected from menu viewers</li>
              </ul>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Restaurant Access Requests</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">If you use the request-access form, we collect your name, email, optional WhatsApp phone, restaurant name, city, and any message you provide so our team can respond. Submitting the form does not create a TapMenu login account. We retain new requests while they are being reviewed and recommend deleting handled requests after 90 days.</p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">How We Use Your Information</h2>
            <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
              <li>Provide and maintain the TapMenu service</li>
              <li>Process restaurant menu updates and analytics</li>
              <li>Send service-related notifications and updates</li>
              <li>Improve our platform and develop new features</li>
              <li>Detect, prevent, and address technical issues or fraud</li>
              <li>Comply with legal obligations</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Data Sharing</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              We do not sell your personal information. We may share data with:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
              <li><strong>Cloud hosting:</strong> Cloudflare</li>
              <li><strong>Database, authentication, and object storage:</strong> Neon</li>
              <li><strong>Menu digitisation:</strong> Google (Gemini) and Groq process menu images or documents submitted for extraction</li>
              <li><strong>Legal Requirements:</strong> When required by law or to protect rights</li>
              <li><strong>Business Transfers:</strong> In case of merger or acquisition</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Data Security</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              We use HTTPS for data in transit and authenticated access controls for account features. No method of transmission or storage over the internet is completely secure.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Your Rights</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              You have the right to:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
              <li>Access your personal data</li>
              <li>Request correction of inaccurate data</li>
              <li>Request deletion of your data (subject to legal requirements)</li>
              <li>Object to processing of your data</li>
              <li>Export your data in a portable format</li>
            </ul>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed mt-4">
              To exercise these rights, contact us at{" "}
              <a href={`mailto:${SITE_CONFIG.contact.email}`} className="font-medium text-[#0a1a33] dark:text-blue-400 hover:underline">
                {SITE_CONFIG.contact.email}
              </a>
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Cookies & Tracking</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              We use essential cookies for authentication and session management. Analytics cookies help us understand usage patterns. You can control cookies through your browser settings.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Children's Privacy</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              TapMenu is not intended for children under 13. We do not knowingly collect personal information from children. If you believe a child has provided us information, please contact us immediately.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Changes to This Policy</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              We may update this Privacy Policy from time to time. Changes will be posted on this page with an updated date. Continued use of TapMenu after changes constitutes acceptance of the updated policy.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Contact Us</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              For questions about this Privacy Policy or our data practices:
            </p>
            <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-2">
              <p className="font-semibold text-zinc-900 dark:text-white">Vyapaar</p>
              <p className="text-sm text-zinc-700 dark:text-zinc-300">
                Email:{" "}
                <a href={`mailto:${SITE_CONFIG.contact.email}`} className="font-medium text-[#0a1a33] dark:text-blue-400 hover:underline">
                  {SITE_CONFIG.contact.email}
                </a>
              </p>
              <p className="text-sm text-zinc-700 dark:text-zinc-300">
                WhatsApp:{" "}
                <a
                  href={getWhatsAppLink("")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#0a1a33] dark:text-blue-400 hover:underline"
                >
                  {SITE_CONFIG.contact.contacts[0].display}
                </a>
              </p>
            </div>
          </section>
        </div>

        {/* Footer Navigation */}
        <div className="pt-8 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap gap-4 justify-between items-center text-sm">
          <Link
            href="/terms"
            className="font-medium text-zinc-600 dark:text-zinc-400 hover:text-[#0a1a33] dark:hover:text-white transition-colors"
          >
            Terms of Service →
          </Link>
          <Link
            href="/"
            className="font-medium text-zinc-600 dark:text-zinc-400 hover:text-[#0a1a33] dark:hover:text-white transition-colors"
          >
            ← Back to Homepage
          </Link>
        </div>
      </article>
    </main>
  );
}
