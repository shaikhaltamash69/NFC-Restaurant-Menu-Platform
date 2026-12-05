import { Navbar } from "@/components/homepage/navbar";
import { HeroSection } from "@/components/homepage/hero-section";
import { HowItWorks } from "@/components/homepage/how-it-works";
import { FeaturesGrid } from "@/components/homepage/features-grid";
import { DemoCTA } from "@/components/homepage/demo-cta";
import { ProductFamily } from "@/components/homepage/product-family";
import { FAQSection } from "@/components/homepage/faq-section";
import { Footer } from "@/components/homepage/footer";

export default function HomePage() {
  return (
    <div className="platform-page min-h-screen">
      <Navbar />
      <main>
        <HeroSection />
        <HowItWorks />
        <FeaturesGrid />
        <DemoCTA />
        <ProductFamily />
        <FAQSection />
      </main>
      <Footer />
    </div>
  );
}
