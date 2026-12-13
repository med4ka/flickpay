import Link from "next/link";
import { ArrowUpRightIcon, SparkleIcon } from "@/components/icons/FlickPayIcons";

const DOCS_URL = "https://www.fiber.world/docs";

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#0B0D12]">
      <div className="mx-auto flex w-full max-w-[1140px] flex-col items-center justify-between gap-4 px-5 py-7 sm:flex-row sm:px-8 sm:py-8">
        {/* Left: Brand mark */}
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C958]/70"
        >
          <span className="relative flex items-center justify-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-[#F6C958]/30 blur-[6px] opacity-80 transition-opacity duration-300 group-hover:opacity-100"
            />
            <SparkleIcon
              tone="gold"
              className="relative h-[20px] w-[20px] transition-transform duration-300 group-hover:scale-105"
            />
          </span>
          <span className="text-[18px] font-bold tracking-[-0.025em] text-white">
            FlickPay
          </span>
        </Link>

        {/* Right: Docs link | divider | Network attribution */}
        <div className="flex flex-wrap items-center justify-center gap-4 text-[13.5px]">
          <a
            href={DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-1 rounded-sm font-medium text-[#D2D8E4] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C958]/70"
          >
            <span>Docs</span>
            <ArrowUpRightIcon className="h-3.5 w-3.5 text-[#A7B0C2] transition-transform duration-200 group-hover:translate-x-[1px] group-hover:-translate-y-[1px] group-hover:text-white" />
          </a>

          <span
            aria-hidden="true"
            className="h-4 w-px bg-white/15"
          />

          <span className="text-[#A8B2C5]">Built on Nervos CKB Fiber</span>
        </div>
      </div>
    </footer>
  );
}
