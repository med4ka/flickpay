"use client";

import { useState } from "react";
import {
  RotateCcwIcon,
  ShieldCheckIcon,
  ShieldPlusIcon,
} from "@/components/icons/FlickPayIcons";

const SPEND_CAP = 10.0;
const INITIAL_SPENT = 7.0;
const INITIAL_REQUEST = 4.0;

interface PolicyState {
  spent: number;
  requestAmount: number;
  status: "BLOCKED" | "SETTLED";
  pulseKey: number;
}

const DEFAULT_STATE: PolicyState = {
  spent: INITIAL_SPENT,
  requestAmount: INITIAL_REQUEST,
  status: "BLOCKED",
  pulseKey: 0,
};

export function SpendingCapSection() {
  const [policy, setPolicy] = useState<PolicyState>(DEFAULT_STATE);

  const isDefault =
    policy.spent === INITIAL_SPENT &&
    policy.requestAmount === INITIAL_REQUEST &&
    policy.status === "BLOCKED";

  const remaining = Math.max(0, Number((SPEND_CAP - policy.spent).toFixed(2)));
  const fillPercent = Math.min(100, Math.max(0, (policy.spent / SPEND_CAP) * 100));

  const simulateCharge = (amount: number) => {
    setPolicy((prev) => {
      const nextSpent = Number((prev.spent + amount).toFixed(2));
      if (nextSpent <= SPEND_CAP) {
        return {
          spent: nextSpent,
          requestAmount: amount,
          status: "SETTLED",
          pulseKey: prev.pulseKey + 1,
        };
      }
      return {
        spent: prev.spent,
        requestAmount: amount,
        status: "BLOCKED",
        pulseKey: prev.pulseKey + 1,
      };
    });
  };

  const handleReset = () => {
    setPolicy((prev) => ({
      ...DEFAULT_STATE,
      pulseKey: prev.pulseKey + 1,
    }));
  };

  const isBlocked = policy.status === "BLOCKED";

  return (
    <section
      id="how-it-works"
      aria-labelledby="spending-cap-heading"
      className="relative scroll-mt-20 bg-[#0B0D12] pt-8 pb-12 sm:pt-12 sm:pb-16"
    >
      <div className="mx-auto w-full max-w-[760px] px-5 sm:px-6">
        {/* Section Heading */}
        <h2
          id="spending-cap-heading"
          className="text-center text-[28px] font-bold leading-[1.15] tracking-[-0.028em] text-white sm:text-[38px] lg:text-[42px]"
        >
          When the next charge hits.
        </h2>

        {/* Dark Policy Card Container */}
        <div className="mt-7 rounded-[18px] border border-white/10 bg-[#10131A]/95 p-5 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-sm sm:mt-9 sm:p-7">
          {/* Top Row: Agent Label & Spent / Cap */}
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <span className="text-[18px] font-semibold tracking-[-0.018em] text-white sm:text-[20px]">
              OpenClaw AI Agent
            </span>
            <span className="font-mono text-[13.5px] font-normal tracking-[-0.01em] text-[#C5CCDA] tabular-nums sm:text-[15px]">
              {policy.spent.toFixed(2)} / {SPEND_CAP.toFixed(2)} RUSD spent
            </span>
          </div>

          {/* Progress Bar (~70% emerald-to-teal by default) */}
          <div
            role="progressbar"
            aria-label="Card spend limit usage"
            aria-valuenow={policy.spent}
            aria-valuemin={0}
            aria-valuemax={SPEND_CAP}
            className="mt-4 h-[11px] w-full overflow-hidden rounded-full bg-white/[0.08] sm:mt-4.5 sm:h-[12px]"
          >
            <div
              style={{ width: `${fillPercent}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[#0FD97E] via-[#13C98D] to-[#1DBBA3] shadow-[0_0_16px_rgba(16,217,126,0.35)] transition-all duration-500 ease-out"
            />
          </div>

          {/* Bottom Alert Row */}
          <div className="mt-5 flex flex-col items-start justify-between gap-3 pt-1 sm:mt-6 sm:flex-row sm:items-center">
            <div className="inline-flex items-center gap-3">
              {isBlocked ? (
                <ShieldPlusIcon className="h-[24px] w-[24px] shrink-0 text-[#E96D5E]" />
              ) : (
                <ShieldCheckIcon className="h-[24px] w-[24px] shrink-0 text-[#10D982]" />
              )}
              <span className="text-[15px] font-medium tracking-[-0.01em] text-[#E6EAF2] tabular-nums sm:text-[16px]">
                {policy.requestAmount.toFixed(2)} RUSD request
              </span>
            </div>

            <span
              key={policy.pulseKey}
              aria-live="polite"
              className={
                isBlocked
                  ? "inline-flex items-center gap-1.5 rounded-[7px] border border-[#E05A4F]/60 bg-[#E05A4F]/[0.10] px-3 py-1 text-[13px] font-medium tracking-[0.005em] text-[#F07167] transition-colors"
                  : "inline-flex items-center gap-1.5 rounded-[7px] border border-[#10B981]/55 bg-[#10B981]/[0.10] px-3 py-1 text-[13px] font-medium tracking-[0.005em] text-[#34D399] transition-colors"
              }
            >
              {isBlocked ? (
                <>
                  <span>Blocked</span>
                  <span aria-hidden="true" className="opacity-70">
                    •
                  </span>
                  <span>Exceeds cap</span>
                </>
              ) : (
                <>
                  <span>Settled</span>
                  <span aria-hidden="true" className="opacity-70">
                    •
                  </span>
                  <span>58ms</span>
                </>
              )}
            </span>
          </div>
        </div>

        {/* Interactive Policy Test Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-between sm:px-1">
          <span className="text-[12.5px] text-[#7F899D]">
            Test enforcement{" "}
            <span className="font-mono text-[#A6B0C3] tabular-nums">
              ({remaining.toFixed(2)} RUSD left)
            </span>
          </span>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => simulateCharge(2.0)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[12.5px] font-medium text-[#D6DCE8] transition-all hover:border-[#10B981]/45 hover:bg-[#10B981]/[0.08] hover:text-white active:scale-[0.98] cursor-pointer"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#10D982]"
              />
              <span>Try 2.00 RUSD</span>
            </button>

            <button
              type="button"
              onClick={() => simulateCharge(4.0)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[12.5px] font-medium text-[#D6DCE8] transition-all hover:border-[#E05A4F]/50 hover:bg-[#E05A4F]/[0.08] hover:text-white active:scale-[0.98] cursor-pointer"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#E96D5E]"
              />
              <span>Try 4.00 RUSD</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              disabled={isDefault}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-transparent px-2.5 py-1.5 text-[12.5px] font-medium text-[#98A2B6] transition-colors hover:border-white/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <RotateCcwIcon className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
