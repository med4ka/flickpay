"use client";

import { useState } from "react";
import { CopyIcon } from "@/components/dashboard/dashboard-icons";
import { abandonChannelApi } from "@/lib/dashboard/api-client";
import type { BackendConnectionState } from "@/lib/dashboard/dashboard-context";
import type { NodeHealthResponse } from "@/lib/dashboard/types";

interface CkbNativePanelProps {
  nodeHealth: NodeHealthResponse | null;
  backendStatus: BackendConnectionState;
  apiBaseUrl: string;
  onRefresh: () => Promise<void>;
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0D12]/90 px-3 py-2">
      <span className="w-[92px] shrink-0 text-[11px] uppercase tracking-wide text-[#7E89A0]">
        {label}
      </span>
      <span
        className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-slate-200"
        title={value}
      >
        {value}
      </span>
      <button
        type="button"
        onClick={copy}
        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11.5px] text-slate-300 hover:bg-white/[0.1] hover:text-white"
      >
        <CopyIcon className="h-3.5 w-3.5" />
        <span>{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}

/**
 * CKB Native is a liquidity rail, not a vault address: L1 CKB funds a payment
 * channel with this node, and the node's local balance is what pays invoices.
 * Funding is an operator action (the node signs the L1 transaction), so this
 * panel shows the target and the live channel state instead of a deposit form.
 */
export function CkbNativePanel({
  nodeHealth,
  backendStatus,
  apiBaseUrl,
  onRefresh,
}: CkbNativePanelProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [abandoning, setAbandoning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const channels = nodeHealth?.channels ?? [];
  const pending = nodeHealth?.pending_channels ?? [];
  const rows = [...channels, ...pending];
  const ready = channels.filter((ch) => ch.enabled && ch.state === "ChannelReady");

  const refresh = async () => {
    setRefreshing(true);
    setError(null);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const abandon = async (channelId: string) => {
    setAbandoning(channelId);
    setError(null);
    setNotice(null);
    try {
      await abandonChannelApi(apiBaseUrl, channelId);
      setNotice(`Channel ${channelId.slice(0, 12)}… abandoned.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not abandon the channel.");
    } finally {
      setAbandoning(null);
      // The channel may already be gone, so refresh regardless of the outcome.
      await onRefresh();
    }
  };

  return (
    <section className="dashboard-panel rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-bold text-white">
            CKB Native — liquidity for this node
          </h2>
          <p className="mt-1 max-w-[640px] text-[12.5px] text-[#9BA5B9]">
            On Fiber, L1 CKB does not land in a user vault address. It funds a
            payment channel: CKB goes into a channel with this node, and the
            node&apos;s local balance is what pays invoices. The vault balance is
            a separate book, funded by top-up invoices.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={refreshing || backendStatus !== "online"}
          className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[12px] text-slate-300 hover:bg-white/[0.08] disabled:opacity-50"
        >
          {refreshing ? "Refreshing…" : "Refresh channels"}
        </button>
      </div>

      {!nodeHealth ? (
        <p className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-[13px] text-slate-400">
          Node unreachable, so there is nothing to fund yet. Check
          <code className="mx-1 font-mono text-slate-300">GET /api/health/node</code>
          and the API logs.
        </p>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <div className="space-y-2.5">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-[#9BA5B9]">
              Fund a channel to this node
            </p>
            <CopyRow label="Node pubkey" value={nodeHealth.pubkey} />
            {nodeHealth.addresses.length > 0 ? (
              nodeHealth.addresses.map((address) => (
                <CopyRow key={address} label="Peer URI" value={address} />
              ))
            ) : (
              <p className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-[12px] text-slate-400">
                The node reports no dialable address (common on a local devnet
                behind Docker).
              </p>
            )}

            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
              <p className="text-[12px] font-semibold text-white">
                On this devnet
              </p>
              <ol className="mt-2 space-y-1.5 text-[12px] text-[#9BA5B9]">
                <li>
                  1. Open a channel with CKB on L1 (minimum 99 CKB):
                  <code className="mt-1 block rounded bg-black/40 px-2 py-1 font-mono text-[11.5px] text-slate-200">
                    npx @truthixify/fiber-forge channel open trio hume cantor 120
                  </code>
                </li>
                <li>2. Press Refresh channels here.</li>
                <li>
                  3. A ready channel appears with a local balance, and the node
                  can pay larger invoices.
                </li>
              </ol>
              <p className="mt-2.5 text-[11.5px] text-[#7E89A0]">
                The node signs and broadcasts the funding transaction itself, so
                this is an operator action, not a user deposit. A channel only
                becomes <code className="font-mono">ChannelReady</code> once both
                sides accept and the funding transaction is mined; a dev chain
                that is not producing blocks leaves it at{" "}
                <code className="font-mono">NegotiatingFunding</code>.
              </p>
            </div>

            <p className="text-[11.5px] text-[#7E89A0]">
              A devnet advertises <code className="font-mono">0.0.0.0</code> as its
              listen address, so peer by pubkey rather than by URI.
            </p>
          </div>

          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wide text-[#9BA5B9]">
              Channels ({ready.length} ready, {pending.length} pending)
            </p>

            {error && <p className="mt-2 text-[12px] text-red-300">{error}</p>}
            {notice && <p className="mt-2 text-[12px] text-emerald-300">{notice}</p>}

            <div className="mt-2 overflow-hidden rounded-xl border border-white/[0.07]">
              <table className="w-full text-left text-[12px]">
                <thead className="bg-white/[0.03] text-[#7E89A0]">
                  <tr>
                    <th className="px-3 py-2 font-medium">Peer</th>
                    <th className="px-3 py-2 font-medium">State</th>
                    <th className="px-3 py-2 font-medium text-right">Local</th>
                    <th className="px-3 py-2 font-medium text-right">Remote</th>
                    <th className="px-3 py-2 font-medium" />
                  </tr>
                </thead>
                <tbody className="font-mono text-slate-200">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-4 text-center text-slate-400">
                        No channels yet.
                      </td>
                    </tr>
                  ) : (
                    rows.map((ch) => (
                      <tr key={ch.channel_id} className="border-t border-white/[0.06]">
                        <td className="px-3 py-2" title={ch.peer_pubkey}>
                          {ch.peer_pubkey.slice(0, 10)}…
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={
                              ch.state === "ChannelReady"
                                ? "text-emerald-400"
                                : "text-amber-300"
                            }
                          >
                            {ch.state}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {ch.local_balance.toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {ch.remote_balance.toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {ch.state !== "ChannelReady" && (
                            <button
                              type="button"
                              onClick={() => void abandon(ch.channel_id)}
                              disabled={abandoning === ch.channel_id}
                              className="rounded-md border border-white/15 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/[0.08] disabled:opacity-40"
                            >
                              {abandoning === ch.channel_id ? "…" : "Abandon"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11.5px] text-[#7E89A0]">
              Local is what this node can spend; remote is what the peer can spend
              toward it. A payment only travels if the paying side has local
              balance.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
