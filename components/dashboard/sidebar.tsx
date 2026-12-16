"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BrandSparkleIcon,
  CardsNavIcon,
  ConnectNavIcon,
  TopUpNavIcon,
} from "@/components/dashboard/dashboard-icons";

export interface NavItem {
  label: string;
  href: string;
  icon: "cards" | "connect" | "topup";
}

export const DASHBOARD_NAV_ITEMS: NavItem[] = [
  { label: "Cards", href: "/dashboard/cards", icon: "cards" },
  { label: "Connect", href: "/dashboard/connect", icon: "connect" },
  { label: "Top-Up", href: "/dashboard/top-up", icon: "topup" },
];

function renderNavIcon(icon: NavItem["icon"], active: boolean) {
  const toneClass = active
    ? "text-[#F6C958]"
    : "text-[#94A3B8] group-hover:text-white";
  switch (icon) {
    case "cards":
      return <CardsNavIcon className={`h-[18px] w-[18px] ${toneClass}`} />;
    case "connect":
      return <ConnectNavIcon className={`h-[18px] w-[18px] ${toneClass}`} />;
    case "topup":
      return <TopUpNavIcon className={`h-[18px] w-[18px] ${toneClass}`} />;
  }
}

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/dashboard/cards") {
    return pathname === "/dashboard" || pathname.startsWith("/dashboard/cards");
  }
  return pathname.startsWith(href);
}

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();

  const navContent = (
    <div className="flex h-full flex-col justify-between px-4 py-6">
      <div>
        {/* Brand Logo */}
        <Link
          href="/dashboard/cards"
          onClick={onCloseMobile}
          className="group mb-9 inline-flex items-center gap-2.5 px-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C958]/70 rounded-lg"
        >
          <span className="relative flex items-center justify-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-[#F6C958]/40 blur-[8px] opacity-85"
            />
            <BrandSparkleIcon
              tone="gold"
              className="relative h-5 w-5 transition-transform duration-200 group-hover:scale-105"
            />
          </span>
          <span className="text-[20px] font-bold tracking-[-0.025em] text-white">
            FlickPay
          </span>
        </Link>

        {/* Primary Dashboard Navigation */}
        <nav aria-label="Dashboard navigation" className="flex flex-col gap-2">
          {DASHBOARD_NAV_ITEMS.map((item) => {
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                aria-current={active ? "page" : undefined}
                className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14.5px] font-medium transition-all duration-150 ${
                  active
                    ? "border border-white/[0.09] bg-white/[0.06] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                    : "border border-transparent text-[#9AA4B8] hover:bg-white/[0.03] hover:text-white"
                }`}
              >
                {renderNavIcon(item.icon, active)}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Subtle footer link back to Landing Page */}
      <div className="border-t border-white/[0.07] pt-4 px-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[12.5px] text-[#7E89A0] transition-colors hover:text-[#D5DCE8]"
        >
          <span>← Back to Landing</span>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="relative z-20 hidden w-[224px] shrink-0 border-r border-white/[0.07] bg-[#0B0D12]/80 backdrop-blur-md lg:block">
        {navContent}
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[250px] border-r border-white/[0.1] bg-[#0B0D12]/95 shadow-2xl">
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="absolute top-5 right-4 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.1] hover:text-white"
            >
              ✕
            </button>
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
