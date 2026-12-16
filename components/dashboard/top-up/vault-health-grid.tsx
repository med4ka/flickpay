"use client";

import {
  LayersIcon,
  NetworkNodesIcon,
  VaultIcon,
} from "@/components/dashboard/dashboard-icons";
import type { BackendConnectionState } from "@/lib/dashboard/dashboard-context";
import type { NodeHealthResponse } from "@/lib/dashboard/types";

interface VaultHealthGridProps {
  vaultBalance: number;
  isDemoMode: boolean;
  backendStatus: BackendConnectionState;
  nodeHealth: NodeHealthResponse | null;
}

export function VaultHealthGrid({
  vaultBalance,
  isDemoMode,
  backendStatus,
  nodeHealth,
}: VaultHealthGridProps) {
  const nodeIsOnline = backendStatus === "online" && nodeHealth !== null;
  const hasReadyChannel =
    nodeHealth?.channels?.some((ch) => ch.enabled && ch.state === "ChannelReady") ??
    false;

  return (
    <section className="space-y-3">
      <h2 className="text-[18px] font-bold tracking-[-0.015em] text-white">
        Vault &amp; Channel Health
      </h2>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Card 1: Available Vault */}
        <div className="dashboard-panel flex items-center gap-4 rounded-2xl p-4 sm:p-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-200">
            <VaultIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0 border-l border-white/[0.08] pl-4">
            <div className="flex items-center gap-2">
              <p className="text-[12px] text-[#9BA5B9]">Available Vault</p>
              {isDemoMode && (
                <span className="rounded bg-[#F6C958]/15 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase text-[#F6C958]">
                  Demo
                </span>
              )}
            </div>
            <p className="mt-1 text-[20px] font-bold text-white tabular-nums">
              {vaultBalance.toFixed(2)} RUSD
            </p>
          </div>
        </div>

        {/* Card 2: FNN Testnet Node */}
        <div className="dashboard-panel flex items-center gap-4 rounded-2xl p-4 sm:p-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-200">
            <NetworkNodesIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0 border-l border-white/[0.08] pl-4">
            <p className="text-[12px] text-[#9BA5B9]">FNN Testnet Node</p>
            <div className="mt-1.5 flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  nodeIsOnline
                    ? "bg-[#22C55E]"
                    : isDemoMode
                      ? "bg-[#22C55E]"
                      : "bg-[#F59E0B]"
                }`}
              />
              <span
                className={`truncate text-[14.5px] font-semibold ${
                  nodeIsOnline || isDemoMode
                    ? "text-[#22C55E]"
                    : "text-amber-300"
                }`}
              >
                {nodeIsOnline
                  ? `Online (${nodeHealth.latency_ms}ms)`
                  : isDemoMode
                    ? "Online (60ms · Demo)"
                    : backendStatus === "checking"
                      ? "Checking..."
                      : "Node Offline"}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: CCH Bridge & Channel Liquidity */}
        <div className="dashboard-panel flex items-center gap-4 rounded-2xl p-4 sm:p-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-200">
            <LayersIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0 border-l border-white/[0.08] pl-4">
            <p className="truncate text-[12px] text-[#9BA5B9]">
              CCH Bridge &amp; Channel Liquidity
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  nodeIsOnline
                    ? hasReadyChannel
                      ? "bg-[#22C55E]"
                      : "bg-[#F59E0B]"
                    : isDemoMode
                      ? "bg-[#22C55E]"
                      : "bg-slate-500"
                }`}
              />
              <span
                className={`truncate text-[14px] font-semibold ${
                  nodeIsOnline
                    ? hasReadyChannel
                      ? "text-[#22C55E]"
                      : "text-amber-300"
                    : isDemoMode
                      ? "text-[#22C55E]"
                      : "text-slate-400"
                }`}
              >
                {nodeIsOnline
                  ? `Local ${nodeHealth.total_local_balance.toFixed(2)} · ${nodeHealth.channel_count} ch`
                  : isDemoMode
                    ? "RUSD + CKB Ready (Demo)"
                    : "Unavailable"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
