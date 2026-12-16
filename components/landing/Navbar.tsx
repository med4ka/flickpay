"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRightIcon, SparkleIcon } from "@/components/icons/FlickPayIcons";

const DOCS_URL = "https://www.fiber.world/docs";

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/[0.08] bg-[#0B0D12]/80 backdrop-blur-md">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex h-[72px] w-full max-w-[1140px] items-center justify-between px-5 sm:px-8"
      >
        {/* Left: Brand mark */}
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C958]/70 rounded-md"
        >
          <span className="relative flex items-center justify-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-[#F6C958]/35 blur-[7px] transition-opacity duration-300 group-hover:opacity-100 opacity-80"
            />
            <SparkleIcon
              tone="gold"
              className="relative h-[22px] w-[22px] transition-transform duration-300 group-hover:scale-105"
            />
          </span>
          <span className="text-[20px] font-bold tracking-[-0.025em] text-white">
            FlickPay
          </span>
        </Link>

        {/* Center: Desktop Navigation Links */}
        <div className="hidden items-center gap-8 md:flex">
          <a
            href="#how-it-works"
            className="text-[14px] font-medium text-[#D2D8E4] transition-colors hover:text-white"
          >
            How it works
          </a>
          <a
            href={DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-1 text-[14px] font-medium text-[#D2D8E4] transition-colors hover:text-white"
          >
            <span>Docs</span>
            <ArrowUpRightIcon className="h-3.5 w-3.5 text-[#A7B0C2] transition-transform duration-200 group-hover:translate-x-[1px] group-hover:-translate-y-[1px] group-hover:text-white" />
          </a>
        </div>

        {/* Right: Primary CTA + Mobile Toggle */}
        <div className="flex items-center gap-2.5">
          <Link
            href="/dashboard"
            className="group inline-flex items-center gap-1.5 rounded-[9px] bg-white px-4 py-2 text-[13.5px] font-semibold text-[#0B0D12] shadow-[0_1px_16px_rgba(255,255,255,0.12)] transition-all duration-200 hover:bg-[#F1F5F9] hover:shadow-[0_2px_20px_rgba(255,255,255,0.2)] active:scale-[0.98]"
          >
            <span>Launch App</span>
            <ArrowUpRightIcon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-[1px] group-hover:-translate-y-[1px]" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white md:hidden"
          >
            {mobileMenuOpen ? (
              <svg
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
                className="h-4.5 w-4.5"
              >
                <path
                  d="M5 5L15 15M15 5L5 15"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
                className="h-4.5 w-4.5"
              >
                <path
                  d="M3.5 6.5H16.5M3.5 13.5H16.5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-white/[0.08] bg-[#0B0D12]/95 px-5 py-4 backdrop-blur-lg md:hidden">
          <div className="flex flex-col gap-3">
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-2 py-2 text-[15px] font-medium text-[#D2D8E4] transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              How it works
            </a>
            <a
              href={DOCS_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-[15px] font-medium text-[#D2D8E4] transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              <span>Docs</span>
              <ArrowUpRightIcon className="h-3.5 w-3.5 text-[#A7B0C2]" />
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
