"use client";

import { useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { WalletIcon } from "@/components/dashboard/dashboard-icons";
import {
  DEFAULT_DEMO_CKB_ADDRESS,
  truncateAddress,
  useDashboard,
} from "@/lib/dashboard/dashboard-context";

function getPageTitle(pathname: string): string {
  if (pathname.startsWith("/dashboard/connect")) return "Connect";
  if (pathname.startsWith("/dashboard/top-up")) return "Top-Up";
  return "Cards";
}

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const pathname = usePathname();
  const title = getPageTitle(pathname);
  const {
    ckbAddress,
    setCkbAddress,
    vaultBalance,
    isDemoMode,
    setIsDemoMode,
    backendStatus,
    nodeLatencyMs,
    publicApiBaseUrl,
  } = useDashboard();

  const [walletOpen, setWalletOpen] = useState(false);
  const [addressInput, setAddressInput] = useState(ckbAddress);

  const handleSaveAddress = (e: FormEvent) => {
    e.preventDefault();
    if (!addressInput.trim()) return;
    setCkbAddress(addressInput);
    setWalletOpen(false);
  };

  const handleResetDemo = () => {
    setCkbAddress(DEFAULT_DEMO_CKB_ADDRESS);
    setAddressInput(DEFAULT_DEMO_CKB_ADDRESS);
    setIsDemoMode(true);
    setWalletOpen(false);
  };

  const networkDotColor =
    backendStatus === "offline"
      ? "bg-[#F59E0B]"
      : "bg-[#22C55E]";

  return (
    <header className="relative z-30 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4 sm:px-8 sm:py-5">
      {/* Left: Mobile drawer button + Page Title */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white lg:hidden"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            className="h-4.5 w-4.5"
          >
            <path
              d="M3.5 6H16.5M3.5 10H16.5M3.5 14H16.5"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <h1 className="text-[24px] font-bold tracking-[-0.025em] text-white sm:text-[28px]">
          {title}
        </h1>
      </div>

      {/* Right: Network status pill + Wallet & Vault pill */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Network Status Pill */}
        <div
          title={
            backendStatus === "online"
              ? `Connected to ${publicApiBaseUrl}${nodeLatencyMs !== null ? ` (${nodeLatencyMs}ms)` : ""}`
              : isDemoMode
                ? "Running in Demo Mode (local API offline or optional)"
                : `API unreachable at ${publicApiBaseUrl}`
          }
          className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#121620]/85 px-3.5 py-1.5 text-[12px] font-medium text-[#D6DCE8] sm:text-[12.5px]"
        >
          <span className="relative flex h-2 w-2 items-center justify-center">
            <span
              className={`inline-flex h-2 w-2 rounded-full ${networkDotColor}`}
            />
          </span>
          <span className="whitespace-nowrap">
            CKB Testnet <span className="text-white/40">·</span> Fiber + BTC LN (CCH)
          </span>
        </div>

        {/* Wallet / Vault Pill with configuration popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setAddressInput(ckbAddress);
              setWalletOpen((prev) => !prev);
            }}
            className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#121620]/90 px-3.5 py-1.5 text-[12px] font-medium text-[#E2E8F0] transition-colors hover:border-[#F6C958]/45 hover:bg-[#171D2B] sm:text-[12.5px]"
          >
            <WalletIcon className="h-3.5 w-3.5 text-[#94A3B8]" />
            <span className="font-mono text-[11.5px] text-white sm:text-[12px]">
              {truncateAddress(ckbAddress)}
            </span>
            <span className="text-white/35">·</span>
            <span className="tabular-nums text-white">
              {vaultBalance.toFixed(2)} RUSD
            </span>
            {isDemoMode && (
              <span className="rounded bg-[#F6C958]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#F6C958]">
                Demo
              </span>
            )}
          </button>

          {walletOpen && (
            <div className="dashboard-panel absolute right-0 mt-2 w-[310px] rounded-2xl p-4 shadow-2xl sm:w-[340px]">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[13px] font-semibold text-white">
                  Wallet &amp; Mode Settings
                </span>
                <button
                  type="button"
                  onClick={() => setWalletOpen(false)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Tutup
                </button>
              </div>

              <form onSubmit={handleSaveAddress} className="space-y-3">
                <div>
                  <label
                    htmlFor="ckb-address-input"
                    className="mb-1 block text-[11.5px] text-slate-400"
                  >
                    CKB Address (untuk query /api/cards)
                  </label>
                  <input
                    id="ckb-address-input"
                    type="text"
                    value={addressInput}
                    onChange={(e) => setAddressInput(e.target.value)}
                    placeholder="ckt1q..."
                    className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 font-mono text-[12px] text-white placeholder:text-slate-500 focus:border-[#F6C958]/60 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2">
                  <div>
                    <p className="text-[12px] font-medium text-white">
                      Demo Mode
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Tampilkan data contoh jika backend mati
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isDemoMode}
                    onClick={() => setIsDemoMode(!isDemoMode)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                      isDemoMode ? "bg-[#10B981]" : "bg-slate-700"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform mt-0.5 ${
                        isDemoMode ? "translate-x-4.5" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-[12px] text-slate-300 hover:bg-white/[0.05]"
                  >
                    Reset Demo
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#0B0D12] hover:bg-slate-200"
                  >
                    Simpan Alamat
                  </button>
                </div>
              </form>

              <p className="mt-3 border-t border-white/[0.07] pt-2.5 text-[11px] text-slate-400">
                API Endpoint:{" "}
                <span className="font-mono text-slate-300">
                  {publicApiBaseUrl}
                </span>{" "}
                ({backendStatus})
              </p>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
