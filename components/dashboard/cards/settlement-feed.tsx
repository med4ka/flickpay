"use client";

import {
  CheckCircleIcon,
  FlameOutlineIcon,
  ShieldAlertIcon,
  VaultIcon,
} from "@/components/dashboard/dashboard-icons";
import type { SettlementLogEntry } from "@/lib/dashboard/types";

interface SettlementFeedProps {
  entries: SettlementLogEntry[];
}

export function SettlementFeed({ entries }: SettlementFeedProps) {
  return (
    <aside className="dashboard-panel h-fit rounded-2xl p-5">
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.8)]" />
          <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-white">
            Ledger Feed
          </h2>
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-slate-400">
          Belum ada baris ledger untuk wallet ini. Charge dan burn akan muncul di
          sini setelah backend mencatatnya.
        </p>
      ) : (
        <ul className="divide-y divide-white/[0.07]">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-start gap-3 py-3.5">
              {entry.type === "SETTLED" && (
                <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#22C55E]" />
              )}
              {entry.type === "BLOCKED" && (
                <ShieldAlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#F87171]" />
              )}
              {entry.type === "FAILED" && (
                <ShieldAlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#F87171]" />
              )}
              {entry.type === "BURNED" && (
                <FlameOutlineIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#CBD5E1]" />
              )}
              {entry.type === "PENDING" && (
                <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#F6C958]" />
              )}
              {entry.type === "TOPUP" && (
                <VaultIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#22C55E]" />
              )}

              <div className="min-w-0 flex-1">
                {entry.type === "SETTLED" && (
                  <>
                    <p className="text-[13.5px] font-medium text-white tabular-nums">
                      -{entry.amount_rusd.toFixed(2)} RUSD{" "}
                      <span className="text-white/40">·</span> Settled
                      {entry.latency_ms !== undefined
                        ? ` (${entry.latency_ms}ms)`
                        : ""}
                    </p>
                    {entry.tx_hash && (
                      <p className="mt-0.5 truncate font-mono text-[12px] text-[#9BA5B9]">
                        {entry.tx_hash}
                      </p>
                    )}
                    {entry.note && (
                      <p className="mt-0.5 truncate text-[12px] text-[#7E89A0]">
                        {entry.note}
                      </p>
                    )}
                  </>
                )}

                {entry.type === "BLOCKED" && (
                  <>
                    <p className="text-[13.5px] font-medium text-white tabular-nums">
                      -{entry.amount_rusd.toFixed(2)} RUSD{" "}
                      <span className="text-white/40">·</span> BLOCKED
                    </p>
                    {entry.reason && (
                      <p className="mt-0.5 text-[12.5px] text-[#9BA5B9]">
                        ({entry.reason})
                      </p>
                    )}
                  </>
                )}

                {entry.type === "FAILED" && (
                  <>
                    <p className="text-[13.5px] font-medium text-white tabular-nums">
                      -{entry.amount_rusd.toFixed(2)} RUSD{" "}
                      <span className="text-white/40">·</span> FAILED
                    </p>
                    {entry.reason && (
                      <p className="mt-0.5 text-[12.5px] text-[#9BA5B9]">
                        ({entry.reason})
                      </p>
                    )}
                  </>
                )}

                {entry.type === "BURNED" && (
                  <p className="text-[13.5px] font-medium text-white tabular-nums">
                    {entry.note ||
                      `Card Burned · ${entry.amount_rusd.toFixed(2)} RUSD Returned`}
                  </p>
                )}

                {entry.type === "PENDING" && (
                  <p className="text-[13.5px] font-medium text-[#F6C958] tabular-nums">
                    -{entry.amount_rusd.toFixed(2)} RUSD · PENDING
                  </p>
                )}

                {entry.type === "TOPUP" && (
                  <>
                    <p className="text-[13.5px] font-medium text-emerald-300 tabular-nums">
                      +{entry.amount_rusd.toFixed(2)} RUSD{" "}
                      <span className="text-white/40">·</span> Top-up settled
                    </p>
                    {entry.tx_hash && (
                      <p className="mt-0.5 truncate font-mono text-[12px] text-[#9BA5B9]">
                        {entry.tx_hash}
                      </p>
                    )}
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
