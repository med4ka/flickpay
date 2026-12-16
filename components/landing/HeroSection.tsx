
import Link from "next/link";
import {
  ArrowDownIcon,
  ArrowUpRightIcon,
} from "@/components/icons/FlickPayIcons";
import { HeroCardsShowcase } from "@/components/landing/HeroCardsShowcase";

export function HeroSection() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate flex flex-col items-center overflow-x-clip bg-gradient-to-b from-[#0B0D12] via-[#0F1626] to-[#0B0D12] pt-11 pb-8 sm:pt-14 sm:pb-12"
    >
      {/* Subtle deep-navy ambient top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[440px]"
        style={{
          background:
            "radial-gradient(ellipse 64% 58% at 50% 18%, rgba(28, 49, 98, 0.42) 0%, rgba(15, 22, 38, 0.16) 52%, rgba(11, 13, 18, 0) 82%)",
        }}
      />

      {/* Copy & CTA Container */}
      <div className="mx-auto flex w-full max-w-[820px] flex-col items-center px-5 text-center sm:px-8">
        {/* Top Live Network Status Badge */}
        <div className="mb-6 inline-flex items-center gap-2.5 text-[13px] font-medium tracking-[0.01em] text-[#D8DFEC] sm:mb-7 sm:text-[14px]">
          <span className="relative flex h-2.5 w-2.5 items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute inline-flex h-full w-full rounded-full bg-[#22C55E]/60 blur-[3px]"
            />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#22C55E]" />
          </span>
          <span>CKB Testnet</span>
          <span aria-hidden="true" className="text-white/40">
            •
          </span>
          <span>Fiber + BTC Lightning</span>
        </div>

        {/* Hero Headline (H1) */}
        <h1
          id="hero-heading"
          className="text-[40px] font-extrabold leading-[1.06] tracking-[-0.032em] text-white sm:text-[58px] lg:text-[72px]"
        >
          <span className="block">Give your AI $10.</span>
          <span className="block">
            Keep the other{" "}
            <span className="text-[#F6C958] drop-shadow-[0_0_28px_rgba(246,201,88,0.22)]">
              $410.
            </span>
          </span>
        </h1>

        {/* Subheadline */}
        <p className="mt-5 max-w-[540px] text-balance text-[15px] leading-[1.6] text-[#B7C0D2] sm:mt-6 sm:text-[17px]">
          Create a disposable card for any agent or app. Set a spending limit,
          lock the recipient, and reclaim what&rsquo;s left.
        </p>

        {/* Primary & Secondary CTAs */}
        <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:mt-9 sm:flex-row sm:gap-7">
          <Link
            href="/dashboard"
            className="group inline-flex items-center justify-center gap-2 rounded-[10px] bg-white px-6 py-3.5 text-[15px] font-semibold text-[#0B0D12] shadow-[0_2px_24px_rgba(255,255,255,0.16)] transition-all duration-200 hover:bg-[#F1F5F9] hover:shadow-[0_4px_28px_rgba(255,255,255,0.24)] active:scale-[0.98]"
          >
            <span>Create a Flick Card</span>
            <ArrowUpRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-[1.5px] group-hover:-translate-y-[1.5px]" />
          </Link>

          <a
            href="#how-it-works"
            className="group inline-flex items-center gap-1.5 px-2 py-2 text-[14.5px] font-medium text-[#D5DCE8] transition-colors hover:text-white"
          >
            <span>See how it works</span>
            <ArrowDownIcon className="h-4 w-4 text-[#A7B2C6] transition-transform duration-200 group-hover:translate-y-0.5 group-hover:text-white" />
          </a>
        </div>
      </div>

      {/* Centerpiece Visual: 3 Overlapping Virtual RUSD Cards over Golden Dotted Wave Horizon */}
      <HeroCardsShowcase />
    </section>
  );
}
