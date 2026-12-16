"use client";

import { useState, type FormEvent } from "react";
import { QrInvoiceBox } from "@/components/dashboard/top-up/qr-invoice-box";
import {
  SwapStepper,
  type SwapStage,
} from "@/components/dashboard/top-up/swap-stepper";
import {
  TopUpTabs,
  type TopUpMethod,
} from "@/components/dashboard/top-up/topup-tabs";
import { VaultHealthGrid } from "@/components/dashboard/top-up/vault-health-grid";
import {
  createLightningTopupApi,
  createRusdTopupApi,
  FlickPayApiError,
} from "@/lib/dashboard/api-client";
import { useDashboard } from "@/lib/dashboard/dashboard-context";

const DEMO_LIGHTNING_INVOICE =
  "lntb524u1p3k8x9fpp5demo9flickpay0lightning0invoice0preview";
const DEMO_RUSD_INVOICE =
  "fibd1000000001demo9flickpay0fiber0rusd0invoice0preview";

// Pinned locale: a bare toLocaleString() formats by the runtime locale, so the
// server (en-US) and the browser (id-ID) disagree and React hydration fails.
const satsFormatter = new Intl.NumberFormat("id-ID");

function formatSats(value: number): string {
  return satsFormatter.format(value);
}

export function TopUpView() {
  const {
    ckbAddress,
    vaultBalance,
    isDemoMode,
    apiBaseUrl,
    backendStatus,
    nodeHealth,
    nodeHealthError,
    refreshNodeHealth,
  } = useDashboard();

  const [activeTab, setActiveTab] = useState<TopUpMethod>("lightning");
  const [amountInput, setAmountInput] = useState("50.00");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [generatedInvoice, setGeneratedInvoice] = useState<{
    method: TopUpMethod;
    invoice: string;
    paymentHash?: string;
    isDemo: boolean;
  } | null>(null);
  const [stage, setStage] = useState<SwapStage>("idle");
  const [loading, setLoading] = useState(false);

  const parsedAmount = Number(amountInput);
  const estimatedSats =
    Number.isFinite(parsedAmount) && parsedAmount > 0
      ? Math.round(parsedAmount * 1048)
      : 0;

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
        "Metode CKB Native belum tersedia di backend saat ini (Coming Soon)."
      );
      return;
    }

    if (!ckbAddress.trim()) {
      setErrorMsg(
        "Alamat CKB belum diisi. Klik info wallet di kanan atas untuk mengisi ckb_address."
      );
      return;
    }

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg("Nominal top-up harus lebih besar dari 0.");
      return;
    }

    setLoading(true);
    try {
      if (backendStatus === "online" && !isDemoMode) {
        if (activeTab === "rusd") {
          const res = await createRusdTopupApi(
            apiBaseUrl,
            ckbAddress,
            parsedAmount
          );
          setGeneratedInvoice({
            method: "rusd",
            invoice: res.invoice_string,
            isDemo: false,
          });
          setStage("invoice_ready");
          setInfoMsg(
            "Invoice Fiber berhasil dibuat dari backend. Bayar invoice ini melalui node Fiber; saldo vault tidak bertambah otomatis di build ini."
          );
          return;
        }

        if (activeTab === "lightning") {
          const res = await createLightningTopupApi(
            apiBaseUrl,
            ckbAddress,
            parsedAmount
          );
          setGeneratedInvoice({
            method: "lightning",
            invoice: res.invoice_string,
            paymentHash: res.payment_hash,
            isDemo: false,
          });
          setStage("awaiting_confirmation");
          setInfoMsg(
            `Invoice BTC Lightning dibuat (payment_hash: ${res.payment_hash.slice(0, 12)}...).`
          );
          return;
        }
      }

      // Demo Mode simulation when backend is offline or Demo Mode is turned on
      const demoInvoice =
        activeTab === "lightning"
          ? `${DEMO_LIGHTNING_INVOICE}_${parsedAmount}`
          : `${DEMO_RUSD_INVOICE}_${parsedAmount}`;

      setGeneratedInvoice({
        method: activeTab,
        invoice: demoInvoice,
        isDemo: true,
      });
      setStage("awaiting_confirmation");
    } catch (err) {
      if (err instanceof FlickPayApiError && err.code === "CCH_NOT_AVAILABLE") {
        setErrorMsg(
          `CCH tidak tersedia di node devnet saat ini (${err.message}). Gunakan tab RUSD Direct untuk membuat invoice nyata.`
        );
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : "Gagal membuat invoice top-up."
        );
      }
      setStage("idle");
    } finally {
      setLoading(false);
    }
  };

  const activeInvoice =
    generatedInvoice && generatedInvoice.method === activeTab
      ? generatedInvoice.invoice
      : isDemoMode && activeTab === "lightning"
        ? DEMO_LIGHTNING_INVOICE
        : isDemoMode && activeTab === "rusd"
          ? DEMO_RUSD_INVOICE
          : null;

  const isPreviewDemo =
    generatedInvoice?.method === activeTab ? generatedInvoice.isDemo : isDemoMode;

  const networkTitle =
    activeTab === "lightning"
      ? "Bitcoin Lightning Testnet"
      : activeTab === "rusd"
        ? "Fiber Network Invoice (Fibd)"
        : "CKB Native Deposit";

  const buttonLabel =
    activeTab === "lightning"
      ? "Generate Lightning Swap QR"
      : activeTab === "rusd"
        ? "Generate RUSD Fiber Invoice"
        : "CKB Native Coming Soon";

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
            Cek Kesehatan Node
          </button>
        )}
      </div>

      {/* Main Top-Up Form + QR Container */}
      <section className="dashboard-panel rounded-2xl p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center">
          {/* Left Form */}
          <form
            onSubmit={handleGenerate}
            className="space-y-3.5 lg:border-r lg:border-white/[0.08] lg:pr-8"
          >
            <div className="flex items-center justify-between">
              <label
                htmlFor="topup-amount-input"
                className="text-[13.5px] font-medium text-[#CBD5E1]"
              >
                Top-Up Amount
              </label>
              {activeTab === "ckb" && (
                <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                  Coming Soon
                </span>
              )}
            </div>

            <div className="relative flex items-center">
              <input
                id="topup-amount-input"
                type="number"
                step="0.01"
                min="0.01"
                disabled={activeTab === "ckb"}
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
                ? `(~${formatSats(estimatedSats)} sats)`
                : activeTab === "rusd"
                  ? "Membuat Fiber invoice (currency: Fibd) via POST /api/topup/rusd."
                  : "Deposit langsung L1 CKB belum tersedia di backend API saat ini."}
            </p>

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
              disabled={loading || activeTab === "ckb"}
              className="w-full rounded-xl bg-white py-3 text-[14.5px] font-semibold text-[#0B0D12] shadow-[0_2px_18px_rgba(255,255,255,0.12)] transition-all hover:bg-slate-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Generating..." : buttonLabel}
            </button>
          </form>

          {/* Right QR & Invoice */}
          <div className="lg:pl-2">
            <QrInvoiceBox
              title={networkTitle}
              invoiceString={activeInvoice}
              isDemoPreview={isPreviewDemo}
              unavailableText={
                activeTab === "ckb"
                  ? "Metode CKB Native belum didukung oleh endpoint backend. Gunakan RUSD Direct atau BTC Lightning."
                  : undefined
              }
            />
          </div>
        </div>

        {/* 3-Step Status Indicator */}
        <div className="mt-6">
          <SwapStepper
            method={activeTab}
            stage={stage}
            isDemoPreview={isPreviewDemo}
          />
        </div>
      </section>

      {nodeHealthError && backendStatus === "online" && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-[12.5px] text-amber-200">
          Info Node Fiber: {nodeHealthError}
        </p>
      )}

      {/* Bottom Health Grid */}
      <VaultHealthGrid
        vaultBalance={vaultBalance}
        isDemoMode={isDemoMode}
        backendStatus={backendStatus}
        nodeHealth={nodeHealth}
      />
    </div>
  );
}
