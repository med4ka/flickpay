
"use client";

import { useEffect, useState } from "react";
import { FlickCardArt } from "@/components/dashboard/cards/flick-card-art";
import type { DashboardCard } from "@/lib/dashboard/types";

// Format durasi dalam menit
function formatDurationMinutes(totalMinutes: number): string {
  if (totalMinutes <= 0) return "Expired";

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;

    return `Expires in ${days}d ${remHours}h`;
  }

  return `Expires in ${hours}h ${minutes}m`;
}

// Format countdown kartu
function formatExpiryCountdown(
  card: DashboardCard,
  nowMs: number | null
): string {
  if (card.status === "BURNED") return "Burned";

  if (card.demo_expires_in_minutes !== undefined) {
    return formatDurationMinutes(card.demo_expires_in_minutes);
  }

  if (nowMs === null) {
    return "Active Window";
  }

  const target = new Date(card.expires_at).getTime();
  const diffMs = target - nowMs;

  if (Number.isNaN(target) || diffMs <= 0) {
    return "Expired";
  }

  return formatDurationMinutes(Math.floor(diffMs / 60000));
}

interface CardItemProps {
  card: DashboardCard;
  onBurn: (cardId: string) => Promise<void>;
  isBurning: boolean;
}

export function CardItem({
  card,
  onBurn,
  isBurning,
}: CardItemProps) {
  const [confirmBurn, setConfirmBurn] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const syncTime = () => setNowMs(Date.now());

    syncTime();

    const interval = setInterval(syncTime, 60000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const isActive = card.status === "ACTIVE";
  const isBurned = card.status === "BURNED";

  const usedAmount = card.spent_amount + card.reserved_amount;

  const progressPct =
    card.spend_cap > 0
      ? Math.min(
        100,
        Math.max(0, (usedAmount / card.spend_cap) * 100)
      )
      : 0;

  const reclaimAmount =
    card.reclaimed_amount !== undefined
      ? card.reclaimed_amount
      : Math.max(
        0,
        card.spend_cap -
        card.spent_amount -
        card.reserved_amount
      );

  return (
    <article className="dashboard-panel rounded-2xl p-4 transition-colors hover:border-white/[0.15] sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">

        {/* Visual Card Miniature */}
        <div className="w-full max-w-[215px] shrink-0 sm:w-[196px]">
          <FlickCardArt
            variant={isBurned ? "silver" : card.variant}
            lastFour={card.last_four}
            asset={card.asset}
            dimmed={isBurned}
          />
        </div>

        {/* Card Details */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-[17px] font-semibold tracking-[-0.01em] text-white">
              {card.label}
            </h3>

            {card.is_demo && (
              <span className="rounded bg-[#F6C958]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#F6C958]">
                Demo
              </span>
            )}
          </div>

          {isBurned ? (
            <div className="mt-3">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-[12.5px] font-medium text-slate-300">
                <span>BURNED</span>
                <span className="text-white/35">·</span>
                <span className="tabular-nums">
                  {reclaimAmount.toFixed(2)} {card.asset} Reclaimed
                </span>
              </span>
            </div>
          ) : (
            <div className="mt-2 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">

              <div className="min-w-0 flex-1 space-y-2.5">

                {/* Status Badge + Connection Subtitle */}
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${isActive
                      ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-400"
                      : "border-amber-500/35 bg-amber-500/15 text-amber-300"
                      }`}
                  >
                    {isActive ? "Active" : card.status}
                  </span>

                  <span className="truncate text-[12.5px] text-[#9BA5B9]">
                    {card.connection_label}
                  </span>
                </div>

                {/* Spending Progress Bar */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[13px] font-medium tabular-nums">
                    <span className="text-white">
                      {usedAmount.toFixed(2)} /{" "}
                      {card.spend_cap.toFixed(2)} {card.asset}{" "}
                      <span className="font-normal text-[#9BA5B9]">
                        spent
                      </span>
                    </span>

                    {card.reserved_amount > 0 && (
                      <span className="text-[11px] text-[#F6C958]">
                        ({card.reserved_amount.toFixed(2)} reserved)
                      </span>
                    )}
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#2DD4BF] transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                {/* Burn & Reclaim Action */}
                <div className="pt-0.5">
                  {!confirmBurn ? (
                    <button
                      type="button"
                      disabled={isBurning}
                      onClick={() => setConfirmBurn(true)}
                      className="inline-flex items-center rounded-lg border border-[#EA580C]/55 bg-[#EA580C]/10 px-3.5 py-1.5 text-[12.5px] font-medium text-[#FB923C] transition-colors hover:border-[#F97316] hover:bg-[#EA580C]/20 disabled:opacity-50"
                    >
                      Burn &amp; Reclaim{" "}
                      {card.remaining.toFixed(2)} {card.asset}
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[12px] text-amber-300">
                        Yakin cabut kartu ini?
                      </span>

                      <button
                        type="button"
                        disabled={isBurning}
                        onClick={async () => {
                          await onBurn(card.card_id);
                          setConfirmBurn(false);
                        }}
                        className="rounded-lg bg-[#EA580C] px-3 py-1 text-[12px] font-semibold text-white hover:bg-[#DC2626] disabled:opacity-50"
                      >
                        {isBurning ? "Memproses..." : "Ya, Burn"}
                      </button>

                      <button
                        type="button"
                        disabled={isBurning}
                        onClick={() => setConfirmBurn(false)}
                        className="rounded-lg border border-white/15 px-2.5 py-1 text-[12px] text-slate-300 hover:bg-white/[0.06]"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Expiration Indicator */}
              <div className="border-t border-white/[0.08] pt-2 text-[12px] text-[#9BA5B9] md:border-t-0 md:border-l md:pt-0 md:pl-4 md:text-right">
                <span className="whitespace-nowrap">
                  {formatExpiryCountdown(card, nowMs)}
                </span>
              </div>

            </div>
          )}
        </div>
      </div>
    </article>
  );
}
