"use client";

import {
  CoinStackIcon,
  CubeIcon,
  LightningIcon,
} from "@/components/dashboard/dashboard-icons";

export type TopUpMethod = "lightning" | "ckb" | "rusd";

interface TopUpTabsProps {
  activeTab: TopUpMethod;
  onSelectTab: (tab: TopUpMethod) => void;
}

const TABS: {
  id: TopUpMethod;
  label: string;
  badge?: string;
}[] = [
  { id: "lightning", label: "BTC Lightning (CCH)" },
  { id: "ckb", label: "CKB Native", badge: "Soon" },
  { id: "rusd", label: "RUSD Direct" },
];

export function TopUpTabs({ activeTab, onSelectTab }: TopUpTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Top-Up payment methods"
      className="flex flex-wrap items-center gap-4 border-b border-white/[0.08] sm:gap-8"
    >
      {TABS.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelectTab(tab.id)}
            className={`relative inline-flex items-center gap-2 pb-3.5 text-[14px] font-medium transition-colors sm:text-[15px] ${
              active
                ? "text-white"
                : "text-[#9BA5B9] hover:text-white"
            }`}
          >
            {tab.id === "lightning" && (
              <LightningIcon
                className={`h-4.5 w-4.5 ${
                  active ? "text-[#F6C958]" : "text-[#9BA5B9]"
                }`}
              />
            )}
            {tab.id === "ckb" && (
              <CubeIcon
                className={`h-4.5 w-4.5 ${
                  active ? "text-[#F6C958]" : "text-[#9BA5B9]"
                }`}
              />
            )}
            {tab.id === "rusd" && (
              <CoinStackIcon
                className={`h-4.5 w-4.5 ${
                  active ? "text-[#F6C958]" : "text-[#9BA5B9]"
                }`}
              />
            )}

            <span>{tab.label}</span>

            {tab.badge && (
              <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                {tab.badge}
              </span>
            )}

            {active && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-[1px] h-[2px] rounded-full bg-[#F6C958] shadow-[0_0_10px_rgba(246,201,88,0.75)]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
