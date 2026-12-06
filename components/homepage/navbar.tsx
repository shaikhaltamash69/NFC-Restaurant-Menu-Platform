"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { TapMenuLogo } from "@/components/branding/tapmenu-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getWhatsAppLink, WHATSAPP_MESSAGES } from "@/lib/site-config";

export function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  // Handle scroll
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { label: "How it works", href: "#how-it-works" },
    { label: "Features", href: "#features" },
    { label: "Demo", href: "#demo" },
    { label: "FAQ", href: "#faq" },
    { label: "Request access", href: "/request-access" },
  ];

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all ${
        isScrolled
          ? "bg-platform-background/80 backdrop-blur-lg border-b border-platform-border shadow-sm"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3">
            <TapMenuLogo size="sm" className={isScrolled ? "text-platform-text" : "text-white"} />
          </Link>

          {/* Desktop nav links */}
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className={`text-sm font-medium transition-colors ${
                  isScrolled
                    ? "text-platform-text-muted hover:text-platform-text"
                    : "text-white/80 hover:text-white"
                }`}
              >
                {link.label}
              </a>
            ))}
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-3">
            <ThemeToggle variant={isScrolled ? "default" : "overlay"} />

            <Link
              href="/login"
              className={`text-sm font-medium transition-colors ${
                isScrolled
                  ? "text-platform-text-muted hover:text-platform-text"
                  : "text-white/80 hover:text-white"
              }`}
            >
              Owner login
            </Link>
            <a
              href={getWhatsAppLink(WHATSAPP_MESSAGES.getQuote)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-full gold-gradient text-vyapaar-navy font-semibold text-sm hover:shadow-lg hover:scale-105 transition-all"
            >
              Get a quote
            </a>
          </div>
        </div>
      </div>
    </nav>
  );
}
