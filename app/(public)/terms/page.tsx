import Link from "next/link";
import type { Metadata } from "next";
import { FileText, ArrowLeft } from "lucide-react";
import { TapMenuLogo } from "@/components/branding/tapmenu-logo";
import { SITE_CONFIG, getWhatsAppLink } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Terms of Service — TapMenu by Vyapaar",
  description: "Terms and conditions for using TapMenu digital menu platform for restaurants.",
  alternates: { canonical: "/terms" },
  robots: SITE_CONFIG.legal.reviewed ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: {
    title: "Terms of Service — TapMenu by Vyapaar",
    description: "Terms and conditions for using TapMenu digital menu platform for restaurants.",
    url: "/terms",
    type: "website",
    siteName: SITE_CONFIG.name,
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "TapMenu by Vyapaar" }],
  },
};

export default function TermsPage() {
  const lastUpdated = SITE_CONFIG.legal.lastUpdated;

  return (
    <main className="min-h-dvh bg-white dark:bg-zinc-950">
      {/* TODO: This is a draft template. Replace with Vyapaar's actual terms of service adapted for TapMenu. Requires legal review before production deployment. */}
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
              <FileText className="h-8 w-8" />
            </div>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-zinc-900 dark:text-white">
            Terms of Service
          </h1>
          <p className="text-lg text-zinc-600 dark:text-zinc-400">
            Last updated: {lastUpdated}
          </p>
        </div>

        {/* Legal Content */}
        <div className="prose prose-zinc dark:prose-invert max-w-none space-y-8">
          
          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Agreement to Terms</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              By accessing or using TapMenu (&quot;the Service&quot;), a product of Vyapaar, you agree to be bound by these Terms of Service. If you do not agree to these terms, do not use the Service.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Service Description</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              TapMenu provides digital menu management services for restaurants, including:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
              <li>NFC and QR code-based digital menu hosting</li>
              <li>Menu content management dashboard</li>
              <li>Analytics and visitor tracking</li>
              <li>Offer and special management</li>
              <li>Multi-language menu support</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Account Registration</h2>
            <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
              <li>You must provide accurate and complete information during registration</li>
              <li>You are responsible for maintaining the security of your account credentials</li>
              <li>You must notify us immediately of any unauthorized access</li>
              <li>One account per restaurant; sharing accounts is prohibited</li>
              <li>We reserve the right to suspend or terminate accounts that violate these terms</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Content Ownership & Responsibility</h2>
            <div className="space-y-3">
              <h3 className="text-xl font-semibold text-zinc-900 dark:text-white">Your Content</h3>
              <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
                <li>You retain ownership of all menu content, images, and data you upload</li>
                <li>You grant us a license to display, process, and store your content to provide the Service</li>
                <li>You are responsible for ensuring your content does not violate any laws or third-party rights</li>
                <li>You must have rights to all images and text you upload</li>
              </ul>

              <h3 className="text-xl font-semibold text-zinc-900 dark:text-white mt-6">Platform Content</h3>
              <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
                <li>TapMenu branding, software, and design remain our intellectual property</li>
                <li>You may not copy, modify, or reverse-engineer the platform</li>
              </ul>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Acceptable Use</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              You agree NOT to:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
              <li>Use the Service for any illegal purpose</li>
              <li>Upload malicious code, viruses, or harmful content</li>
              <li>Attempt to gain unauthorized access to our systems</li>
              <li>Scrape, copy, or replicate the platform without permission</li>
              <li>Upload false, misleading, or fraudulent menu information</li>
              <li>Harass, abuse, or harm other users or our staff</li>
              <li>Use the Service to compete with TapMenu or Vyapaar products</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Plans and Fees</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              Any fees and plan conditions applicable to your account will be explained separately before you choose a paid service. No price or plan terms are created by this document.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Service Availability</h2>
            <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
              <li>Service access may be interrupted by maintenance, outages, or events beyond our control; uninterrupted availability is not guaranteed</li>
              <li>Scheduled maintenance will be communicated in advance when possible</li>
              <li>We are not liable for service interruptions beyond our control</li>
              <li>We reserve the right to modify or discontinue features with notice</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Data & Privacy</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              Your use of TapMenu is also governed by our{" "}
              <Link href="/privacy" className="font-medium text-[#0a1a33] dark:text-blue-400 hover:underline">
                Privacy Policy
              </Link>
              . We use HTTPS for data in transit and authenticated access controls. No system is completely secure.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Termination</h2>
            <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
              <li>You may cancel your account at any time through your dashboard or by contacting support</li>
              <li>We may suspend or terminate accounts that violate these terms</li>
              <li>Upon termination, your menu will be taken offline within 24 hours</li>
              <li>You may request a data export before account closure</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Limitation of Liability</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              To the fullest extent permitted by law, TapMenu and Vyapaar shall not be liable for:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-zinc-700 dark:text-zinc-300">
              <li>Indirect, incidental, or consequential damages</li>
              <li>Loss of profits, revenue, or data</li>
              <li>Service interruptions or data loss</li>
              <li>Third-party actions or content</li>
            </ul>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed mt-4">
              Our total liability shall not exceed the amount you paid in the last 12 months.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Indemnification</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              You agree to indemnify and hold harmless TapMenu, Vyapaar, and our affiliates from any claims, damages, or expenses arising from your use of the Service, your content, or your violation of these terms.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Changes to Terms</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              We may update these Terms of Service from time to time. Material changes will be communicated via email or dashboard notification. Continued use after changes constitutes acceptance.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Governing Law</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              These terms are governed by the laws of India. Disputes shall be resolved in the courts of [jurisdiction - TODO: specify city/state].
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Contact Us</h2>
            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              For questions about these Terms of Service:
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
            href="/privacy"
            className="font-medium text-zinc-600 dark:text-zinc-400 hover:text-[#0a1a33] dark:hover:text-white transition-colors"
          >
            Privacy Policy →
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
