"use client";

import { useState } from "react";
import { getWhatsAppLink, WHATSAPP_MESSAGES } from "@/lib/site-config";

export function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const faqs = [
    {
      question: "Does the guest need an app?",
      answer: "No. Tapping the NFC stand or scanning the QR code opens the menu directly in their phone's browser. Nothing to download or install.",
    },
    {
      question: "What if a phone doesn't support NFC?",
      answer: "Every setup includes a QR code backup that opens the same menu. It works with practically any smartphone camera.",
    },
    {
      question: "Can I change prices after the stand is printed?",
      answer: "Yes! Your stand and QR code point to your live menu. Log in to your dashboard to update prices, descriptions, offers, or add new dishes — the stand never needs reprinting.",
    },
    {
      question: "How much does it cost?",
      answer: (
        <>
          Pricing depends on your menu size and customization needs.{" "}
          <a
            href={getWhatsAppLink(WHATSAPP_MESSAGES.getQuote)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-platform-brand hover:underline font-medium"
          >
            Message us on WhatsApp
          </a>
          {" "}for an exact quote — a real person replies.
        </>
      ),
    },
    {
      question: "Who owns the data?",
      answer: "You do. Your menu, your analytics, your customer insights. We provide the platform; you control the content and can export everything anytime.",
    },
  ];

  return (
    <section id="faq" className="py-20 bg-platform-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold text-platform-text mb-4">
            Questions, answered
          </h2>
          <p className="text-xl text-platform-text-muted">
            Anything else?{" "}
            <a
              href={getWhatsAppLink(WHATSAPP_MESSAGES.support)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-platform-brand hover:underline"
            >
              Message us on WhatsApp
            </a>
            {" "}— a real person replies.
          </p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;

            return (
              <div
                key={index}
                className="border border-platform-border rounded-xl overflow-hidden bg-platform-surface shadow-sm"
              >
                <button
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="w-full text-left px-6 py-4 flex items-center justify-between hover:bg-platform-surface-2 transition-colors"
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${index}`}
                >
                  <span className="font-semibold text-platform-text pr-8">
                    {faq.question}
                  </span>
                  <svg
                    className={`w-5 h-5 text-platform-text-muted transition-transform shrink-0 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </button>

                <div
                  id={`faq-answer-${index}`}
                  className={`overflow-hidden transition-all ${
                    isOpen ? "max-h-96" : "max-h-0"
                  }`}
                  role="region"
                  aria-labelledby={`faq-question-${index}`}
                >
                  <div className="px-6 pb-4 text-platform-text-muted leading-relaxed">
                    {faq.answer}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
