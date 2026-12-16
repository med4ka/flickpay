"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircleIcon,
  CopyIcon,
  ShieldAlertIcon,
} from "@/components/dashboard/dashboard-icons";
import { chargeInvoiceApi } from "@/lib/dashboard/api-client";
import type {
  DashboardCard,
  SettlementLogEntry,
} from "@/lib/dashboard/types";

function maskApiKey(key: string): string {
  if (key.length <= 16) return "flk_live_••••••••842a";
  return `${key.slice(0, 9)}••••••••${key.slice(-4)}`;
}

interface AgentApiPanelProps {
  cards: DashboardCard[];
  selectedCardId: string;
  onSelectCard: (cardId: string) => void;
  apiBaseUrl: string;
  backendOnline: boolean;
  sessionApiKeys: Record<string, string>;
  onBurnCard: (cardId: string) => Promise<void>;
  onChargeRecorded: (entry: SettlementLogEntry) => void;
  logs: SettlementLogEntry[];
}

export function AgentApiPanel({
  cards,
  selectedCardId,
  onSelectCard,
  apiBaseUrl,
  backendOnline,
  sessionApiKeys,
  onBurnCard,
  onChargeRecorded,
  logs,
}: AgentApiPanelProps) {
  const [copiedField, setCopiedField] = useState<
    "endpoint" | "key" | "curl" | null
  >(null);
  const [confirmBurn, setConfirmBurn] = useState(false);
  const [burning, setBurning] = useState(false);

  const [testOpen, setTestOpen] = useState(false);
  const [manualKey, setManualKey] = useState("");
  const [invoiceInput, setInvoiceInput] = useState("");
  const [charging, setCharging] = useState(false);
  const [chargeError, setChargeError] = useState<string | null>(null);

  const activeCards = cards.filter((c) => c.status === "ACTIVE");
  const selectedCard =
    activeCards.find((c) => c.card_id === selectedCardId) || activeCards[0];

  const chargeEndpoint = `${apiBaseUrl}/api/v1/charge`;

  const storedKey = selectedCard
    ? sessionApiKeys[selectedCard.card_id]
    : undefined;
  const maskedDisplayKey = storedKey
    ? maskApiKey(storedKey)
    : selectedCard?.is_demo
      ? "flk_live_••••••••842a"
      : "Key hashed on server (only shown once at creation)";

  const curlSnippet = `curl -X POST ${chargeEndpoint} \\
  -H "Authorization: Bearer $FLICK_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"invoice":"$INVOICE"}'`;

  const copyText = async (
    text: string,
    field: "endpoint" | "key" | "curl"
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleTestCharge = async (e: FormEvent) => {
    e.preventDefault();
    setChargeError(null);

    const tokenToUse = (manualKey || storedKey || "").trim();
    if (!tokenToUse) {
      setChargeError(
        "Masukkan Bearer API key (flk_live_...) atau buat kartu baru terlebih dahulu."
      );
      return;
    }
    if (!invoiceInput.trim()) {
      setChargeError("Masukkan Fiber invoice string terlebih dahulu.");
      return;
    }

    setCharging(true);
    try {
      const res = await chargeInvoiceApi(apiBaseUrl, tokenToUse, invoiceInput);
      onChargeRecorded({
        id: `charge-${Date.now()}`,
        type: res.status === "SETTLED" ? "SETTLED" : "PENDING",
        http_status: res.status === "SETTLED" ? 200 : 202,
        latency_ms: res.latency_ms,
        amount_rusd: 1.0,
        tx_hash: `${res.payment_hash.slice(0, 8)}...${res.payment_hash.slice(-4)}`,
        created_at: new Date().toISOString(),
        is_demo: false,
      });
      setInvoiceInput("");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Charge gagal.";
      setChargeError(msg);
      onChargeRecorded({
        id: `charge-err-${Date.now()}`,
        type: "BLOCKED",
        http_status: 403,
        amount_rusd: 0,
        reason: msg.slice(0, 42),
        created_at: new Date().toISOString(),
        is_demo: false,
      });
    } finally {
      setCharging(false);
    }
  };

  return (
    <section className="dashboard-panel flex flex-col justify-between rounded-2xl p-5 sm:p-6">
      <div className="space-y-4">
        <h2 className="text-[20px] font-bold tracking-[-0.02em] text-white">
          Connect AI Agent / API
        </h2>

        {/* Active Card Selector */}
        <div>
          <label htmlFor="agent-card-select" className="sr-only">
            Select active Flick Card for AI Agent
          </label>
          <select
            id="agent-card-select"
            value={selectedCard?.card_id || ""}
            onChange={(e) => {
              onSelectCard(e.target.value);
              setConfirmBurn(false);
            }}
            disabled={activeCards.length === 0}
            className="w-full rounded-xl border border-white/[0.12] bg-[#0B0D12]/90 px-4 py-2.5 text-[13.5px] font-medium text-white focus:border-[#F6C958]/60 focus:outline-none disabled:opacity-50"
          >
            {activeCards.length === 0 ? (
              <option value="">Tidak ada kartu Active tersedia</option>
            ) : (
              activeCards.map((card) => (
                <option key={card.card_id} value={card.card_id}>
                  Using: {card.label} · {card.remaining.toFixed(2)}{" "}
                  {card.asset} left{card.is_demo ? " (Demo)" : ""}
                </option>
              ))
            )}
          </select>
        </div>

        {/* POST Endpoint Box */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.1] bg-[#0B0D12]/90 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="shrink-0 rounded-md bg-emerald-500/20 px-2 py-0.5 font-mono text-[11.5px] font-bold text-emerald-400">
              POST
            </span>
            <span className="truncate font-mono text-[13px] text-slate-200">
              {chargeEndpoint}
            </span>
          </div>
          <button
            type="button"
            onClick={() => copyText(chargeEndpoint, "endpoint")}
            title="Salin Endpoint URL"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[12px] text-slate-400 hover:bg-white/[0.06] hover:text-white"
          >
            <CopyIcon className="h-4 w-4" />
            {copiedField === "endpoint" && (
              <span className="text-emerald-400">Copied</span>
            )}
          </button>
        </div>

        {/* Bearer Key Row */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[13px] font-medium text-[#9BA5B9]">
            Bearer Key
          </span>
          <div className="min-w-[170px] flex-1 truncate rounded-xl border border-white/[0.1] bg-[#0B0D12]/90 px-3 py-2 font-mono text-[12.5px] text-slate-200">
            {maskedDisplayKey}
          </div>

          <button
            type="button"
            disabled={!storedKey}
            title={
              storedKey
                ? "Salin Bearer Key sesi ini"
                : "Key hanya muncul 1x saat kartu dibuat (tidak disimpan di server)"
            }
            onClick={() => storedKey && copyText(storedKey, "key")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] px-3 py-2 text-[12.5px] font-medium text-white transition-colors hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <CopyIcon className="h-3.5 w-3.5" />
            <span>{copiedField === "key" ? "Copied" : "Copy"}</span>
          </button>

          {selectedCard && !confirmBurn && (
            <button
              type="button"
              onClick={() => setConfirmBurn(true)}
              className="rounded-lg border border-[#EA580C]/55 bg-[#EA580C]/10 px-3 py-2 text-[12.5px] font-medium text-[#FB923C] transition-colors hover:border-[#F97316] hover:bg-[#EA580C]/20"
            >
              Burn Key
            </button>
          )}

          {selectedCard && confirmBurn && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={burning}
                onClick={async () => {
                  setBurning(true);
                  try {
                    await onBurnCard(selectedCard.card_id);
                  } finally {
                    setBurning(false);
                    setConfirmBurn(false);
                  }
                }}
                className="rounded-lg bg-[#EA580C] px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#DC2626] disabled:opacity-50"
              >
                {burning ? "Burning..." : "Confirm Burn"}
              </button>
              <button
                type="button"
                disabled={burning}
                onClick={() => setConfirmBurn(false)}
                className="rounded-lg border border-white/15 px-2.5 py-1.5 text-[12px] text-slate-300 hover:bg-white/[0.06]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {/* cURL Snippet */}
        <div className="relative rounded-xl border border-white/[0.1] bg-[#090B10] p-3.5">
          <button
            type="button"
            onClick={() => copyText(curlSnippet, "curl")}
            className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-slate-300 hover:bg-white/[0.1]"
          >
            <CopyIcon className="h-3 w-3" />
            <span>{copiedField === "curl" ? "Copied" : "Copy"}</span>
          </button>
          <pre className="overflow-x-auto pr-16 font-mono text-[12px] leading-[1.6] text-slate-300">
            <code>{curlSnippet}</code>
          </pre>
        </div>

        {/* Optional Live Charge Tester for /api/v1/charge */}
        {backendOnline && (
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
            <button
              type="button"
              onClick={() => setTestOpen((prev) => !prev)}
              className="flex w-full items-center justify-between text-[12.5px] font-medium text-slate-300 hover:text-white"
            >
              <span>Test Charge Invoice (POST /api/v1/charge)</span>
              <span>{testOpen ? "▲" : "▼"}</span>
            </button>

            {testOpen && (
              <form onSubmit={handleTestCharge} className="mt-3 space-y-2.5">
                {!storedKey && (
                  <input
                    type="password"
                    value={manualKey}
                    onChange={(e) => setManualKey(e.target.value)}
                    placeholder="Bearer flk_live_..."
                    className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 font-mono text-[12px] text-white placeholder:text-slate-500 focus:border-[#F6C958]/60 focus:outline-none"
                  />
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={invoiceInput}
                    onChange={(e) => setInvoiceInput(e.target.value)}
                    placeholder="Paste Fiber invoice (fibd1... / fibt1...)"
                    className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 font-mono text-[12px] text-white placeholder:text-slate-500 focus:border-[#F6C958]/60 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={charging}
                    className="shrink-0 rounded-lg bg-white px-3.5 py-2 text-[12px] font-semibold text-[#0B0D12] hover:bg-slate-200 disabled:opacity-50"
                  >
                    {charging ? "Sending..." : "Charge"}
                  </button>
                </div>
                {chargeError && (
                  <p className="text-[12px] text-red-300">{chargeError}</p>
                )}
              </form>
            )}
          </div>
        )}
      </div>

      {/* Live API Settlement Log */}
      <div className="mt-6 border-t border-white/[0.08] pt-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[15.5px] font-semibold text-white">
            Live API Settlement Log
          </h3>
          {logs.some((l) => l.is_demo) && (
            <span className="rounded bg-[#F6C958]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#F6C958]">
              Demo
            </span>
          )}
        </div>

        {logs.length === 0 ? (
          <p className="py-4 text-[13px] text-slate-400">
            Belum ada log API pada sesi ini.
          </p>
        ) : (
          <ul className="divide-y divide-white/[0.07]">
            {logs.slice(0, 5).map((log) => (
              <li
                key={log.id}
                className="flex items-center gap-3 py-3 font-mono text-[12.5px]"
              >
                {log.type === "SETTLED" ? (
                  <CheckCircleIcon className="h-5 w-5 shrink-0 text-[#22C55E]" />
                ) : (
                  <ShieldAlertIcon className="h-5 w-5 shrink-0 text-[#F87171]" />
                )}

                {log.type === "SETTLED" ? (
                  <span className="truncate text-slate-200 tabular-nums">
                    <span className="font-semibold text-white">
                      {log.http_status || 200} SETTLED
                    </span>{" "}
                    <span className="text-white/35">·</span>{" "}
                    {log.latency_ms ?? 58}ms{" "}
                    <span className="text-white/35">·</span> -
                    {log.amount_rusd.toFixed(2)} RUSD{" "}
                    {log.tx_hash && (
                      <>
                        <span className="text-white/35">·</span>{" "}
                        <span className="text-[#9BA5B9]">{log.tx_hash}</span>
                      </>
                    )}
                  </span>
                ) : (
                  <span className="truncate text-slate-200">
                    <span className="font-semibold text-white">
                      {log.http_status || 403} {log.type}
                    </span>{" "}
                    {log.reason && (
                      <>
                        <span className="text-white/35">·</span>{" "}
                        <span className="text-[#9BA5B9]">{log.reason}</span>
                      </>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
