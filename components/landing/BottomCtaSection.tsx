import Link from "next/link";
import { ArrowUpRightIcon } from "@/components/icons/FlickPayIcons";

export function BottomCtaSection() {
  return (
    <section
      aria-labelledby="bottom-cta-heading"
      className="bg-[#0B0D12] pt-8 pb-16 sm:pt-10 sm:pb-24"
    >
      <div className="mx-auto flex w-full max-w-[760px] flex-col items-center px-5 text-center sm:px-6">
        <h2
          id="bottom-cta-heading"
          className="text-[28px] font-bold leading-[1.15] tracking-[-0.028em] text-white sm:text-[36px] lg:text-[40px]"
        >
          Ready to set the limit?
        </h2>

        <div className="mt-6 sm:mt-7">
          <Link
            href="/dashboard"
            className="group inline-flex items-center justify-center gap-2 rounded-[10px] bg-white px-7 py-3.5 text-[15px] font-semibold text-[#0B0D12] shadow-[0_2px_24px_rgba(255,255,255,0.16)] transition-all duration-200 hover:bg-[#F1F5F9] hover:shadow-[0_4px_28px_rgba(255,255,255,0.24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C958] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0D12] active:scale-[0.98]"
          >
            <span>Launch App</span>
            <ArrowUpRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-[1.5px] group-hover:-translate-y-[1.5px]" />
          </Link>
        </div>
      </div>
    </section>
  );
}
