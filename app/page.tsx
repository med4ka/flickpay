import { BottomCtaSection } from "@/components/landing/BottomCtaSection";
import { Footer } from "@/components/landing/Footer";
import { HeroSection } from "@/components/landing/HeroSection";
import { Navbar } from "@/components/landing/Navbar";
import { SpendingCapSection } from "@/components/landing/SpendingCapSection";
import { ValuePropGrid } from "@/components/landing/ValuePropGrid";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D12] text-white">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <SpendingCapSection />
        <ValuePropGrid />
        <BottomCtaSection />
      </main>
      <Footer />
    </div>
  );
}
