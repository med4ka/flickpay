"use client";

import { useMemo, useState, type FormEvent } from "react";
import { QrInvoiceBox } from "@/components/dashboard/top-up/qr-invoice-box";
import { SwapStepper, type TopupStage } from "@/components/dashboard/top-up/swap-stepper";
import { TopUpTabs, type TopUpMethod } from "@/components/dashboard/top-up/topup-tabs";
import { VaultHealthGrid } from "@/components/dashboard/top-up/vault-health-grid";
import {
  createLightningTopupApi,
  createRusdTopupApi,
  FlickPayApiError,
} from "@/lib/dashboard/api-client";
import { useDashboard } from "@/lib/dashboard/dashboard-context";
import type { TopupView } from "@/lib/dashboard/types";

function stageFor(topup: TopupView | null): TopupStage {
  if (!topup) return "idle";
  switch (topup.status) {
    case "PAID":
      return "paid";
    case "EXPIRED":
    case "CANCELLED":
      return "expired";
    default:
      return "awaiting_payment";
  }
}

function statusTone(status: TopupView["status"]): string {
  switch (status) {
    case "PAID":
      return "text-emerald-400";
    case "OPEN":
      return "text-[#F6C958]";
    default:
      return "text-slate-400";
  }
}

export function TopUpView() {
  const {
    ckbAddress,
    vaultBalance,
    apiBaseUrl,
    backendStatus,
    nodeHealth,
    nodeHealthError,
    refreshNodeHealth,
    topups,
    topupError,
    refreshTopups,
    refreshVault,
  } = useDashboard();

  const [activeTab, setActiveTab] = useState<TopUpMethod>("rusd");
  const [amountInput, setAmountInput] = useState("50.00");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  // Tied to the wallet it was minted for: switching wallets must not leave the
  // previous account's invoice on screen.
  const [created, setCreated] = useState<{ topup: TopupView; address: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const parsedAmount = Number(amountInput);

  // The newest invoice that belongs to the active rail, straight from the API.
  // The list wins over the local response as soon as it refreshes, otherwise the
  // stepper would keep showing OPEN after the poller moved the row to PAID.
  const railTopup = useMemo(() => {
    if (activeTab === "ckb") return null;
    const justCreated =
      created && created.address === ckbAddress.trim() ? created.topup : null;
    if (justCreated) {
      const fresh = topups.find((t) => t.topup_id === justCreated.topup_id);
      if (fresh) return fresh;
      if (justCreated.source === activeTab) return justCreated;
    }
    return topups.find((t) => t.source === activeTab) ?? null;
  }, [activeTab, ckbAddress, created, topups]);

  const handleTabChange = (tab: TopUpMethod) => {
    setActiveTab(tab);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (activeTab === "ckb") {
      setErrorMsg(
        "CKB Native deposits are not wired yet: there is no endpoint that watches L1 deposits."
      );
      return;
    }

    if (!ckbAddress.trim()) {
      setErrorMsg("Set a vault wallet first, then generate an invoice.");
      return;
    }

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg("The top-up amount must be greater than 0.");
      return;
    }

    setLoading(true);
    try {
      const res =
        activeTab === "rusd"
          ? await createRusdTopupApi(apiBaseUrl, ckbAddress, parsedAmount)
          : await createLightningTopupApi(apiBaseUrl, ckbAddress, parsedAmount);

      setCreated({
        address: ckbAddress.trim(),
        topup: {
          topup_id: res.topup_id,
          amount: res.amount,
          asset: res.asset,
          currency: res.currency,
          source: res.source,
          invoice_string: res.invoice_string,
          payment_hash: res.payment_hash,
          status: "OPEN",
          paid_at: null,
          created_at: res.created_at,
        },
      });
      setInfoMsg(
        "Invoice minted by the node. The vault balance moves once the invoice is paid and the node reports PAID."
      );
      await Promise.all([refreshTopups(), refreshVault()]);
    } catch (err) {
      if (err instanceof FlickPayApiError && err.code === "CCH_NOT_AVAILABLE") {
        setErrorMsg(
          `CCH is not available on this node (${err.message}). Use the RUSD Direct tab for a real invoice.`
        );
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : "Could not create the top-up invoice."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const networkTitle =
    activeTab === "lightning"
      ? "Bitcoin Lightning (CCH)"
      : activeTab === "rusd"
        ? "Fiber invoice (Fibd)"
        : "CKB Native deposit";

  const buttonLabel =
    activeTab === "lightning"
      ? "Generate Lightning invoice"
      : activeTab === "rusd"
        ? "Generate Fiber invoice"
        : "CKB Native — not available";

  const stage = stageFor(railTopup);
  const canGenerate = Boolean(ckbAddress) && activeTab !== "ckb";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <TopUpTabs activeTab={activeTab} onSelectTab={handleTabChange} />
        </div>
        {backendStatus === "online" && (
          <button
            type="button"
            onClick={() => void refreshNodeHealth()}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[12px] text-slate-300 hover:bg-white/[0.08]"
          >
            Check node health
          </button>
        )}
      </div>

      <section className="dashboard-panel rounded-2xl p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center">
          <form
            onSubmit={handleGenerate}
            className="space-y-3.5 lg:border-r lg:border-white/[0.08] lg:pr-8"
          >
            <div className="flex items-center justify-between">
              <label
                htmlFor="topup-amount-input"
                className="text-[13.5px] font-medium text-[#CBD5E1]"
              >
                Top-up amount
              </label>
              {activeTab === "ckb" && (
                <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                  Not available
                </span>
              )}
            </div>

            <div className="relative flex items-center">
              <input
                id="topup-amount-input"
                type="number"
                step="0.01"
                min="0.01"
                disabled={!canGenerate}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="50.00"
                className="w-full rounded-xl border border-white/[0.14] bg-[#0B0D12]/90 py-3 pr-20 pl-4 text-[20px] font-bold text-white tabular-nums placeholder:text-slate-600 focus:border-[#F6C958]/60 focus:outline-none disabled:opacity-50"
              />
              <span className="pointer-events-none absolute right-4 text-[16px] font-bold text-white">
                {activeTab === "ckb" ? "CKB" : "RUSD"}
              </span>
            </div>

            <p className="text-[12.5px] text-[#9BA5B9] tabular-nums">
              {activeTab === "lightning"
                ? "The Lightning invoice is created through CCH; it needs a node with an LND backend."
                : activeTab === "rusd"
                  ? "Fiber invoice (currency: Fibd) via POST /api/topup/rusd."
                  : "Depositing L1 CKB directly is not implemented in this API yet."}
            </p>

            {!ckbAddress && (
              <p className="rounded-lg border border-[#F6C958]/25 bg-[#F6C958]/5 px-3 py-2 text-[12.5px] text-[#F6C958]">
                Set a vault wallet above to mint an invoice for it.
              </p>
            )}

            {errorMsg && (
              <p className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-[12.5px] text-red-300">
                {errorMsg}
              </p>
            )}

            {infoMsg && (
              <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[12.5px] text-emerald-200">
                {infoMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !canGenerate}
              className="w-full rounded-xl bg-white py-3 text-[14.5px] font-semibold text-[#0B0D12] shadow-[0_2px_18px_rgba(255,255,255,0.12)] transition-all hover:bg-slate-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Generating…" : buttonLabel}
            </button>
          </form>

          <div className="lg:pl-2">
            <QrInvoiceBox
              title={networkTitle}
              invoiceString={railTopup?.invoice_string ?? null}
              unavailableText={
                activeTab === "ckb"
                  ? "CKB Native deposits are not supported by the backend. Use RUSD Direct or BTC Lightning."
                  : undefined
              }
            />
            {railTopup && (
              <p className="mt-3 font-mono text-[11.5px] text-[#7E89A0]">
                {railTopup.amount.toFixed(2)} {railTopup.asset} ·{" "}
                <span className={statusTone(railTopup.status)}>
                  {railTopup.status}
                </span>
              </p>
            )}
          </div>
        </div>

        <div className="mt-6">
          <SwapStepper method={activeTab} stage={stage} />
        </div>
      </section>

      {nodeHealthError && backendStatus === "online" && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-[12.5px] text-amber-200">
          Fiber node info: {nodeHealthError}
        </p>
      )}

      <section className="dashboard-panel rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[17px] font-bold text-white">Top-up history</h2>
          {topupError && (
            <span className="text-[12px] text-red-300">{topupError}</span>
          )}
        </div>

        {topups.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-slate-400">
            No top-up invoices for this wallet yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-white/[0.07]">
            {topups.map((topup) => (
              <li
                key={topup.topup_id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 font-mono text-[12.5px]"
              >
                <span className="text-slate-200 tabular-nums">
                  {topup.amount.toFixed(2)} {topup.asset}{" "}
                  <span className="text-white/35">·</span> {topup.source}
                </span>
                <span className={statusTone(topup.status)}>{topup.status}</span>
                <span className="text-[#7E89A0]">
                  {topup.paid_at
                    ? `paid ${new Date(topup.paid_at).toLocaleString("en-GB")}`
                    : new Date(topup.created_at).toLocaleString("en-GB")}
                </span>
                <span className="text-[#5C6577]" title={topup.payment_hash}>
                  {topup.payment_hash.slice(0, 12)}…
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <VaultHealthGrid
        vaultBalance={vaultBalance}
        backendStatus={backendStatus}
        nodeHealth={nodeHealth}
      />
    </div>
  );
}
