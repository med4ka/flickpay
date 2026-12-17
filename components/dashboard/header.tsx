"use client";

import { useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { WalletIcon } from "@/components/dashboard/dashboard-icons";
import { truncateAddress, useDashboard } from "@/lib/dashboard/dashboard-context";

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
    backendStatus,
    nodeHealth,
    nodeLatencyMs,
    publicApiBaseUrl,
  } = useDashboard();

  const [walletOpen, setWalletOpen] = useState(false);
  const [addressInput, setAddressInput] = useState(ckbAddress);
  const [addressError, setAddressError] = useState<string | null>(null);

  const handleSaveAddress = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = addressInput.trim();
    if (!trimmed) {
      setAddressError("Alamat CKB tidak boleh kosong.");
      return;
    }
    setAddressError(null);
    setCkbAddress(trimmed);
    setWalletOpen(false);
  };

  const networkDotColor =
    backendStatus === "offline" ? "bg-[#F59E0B]" : "bg-[#22C55E]";

  // The pill shows what the node actually reports, not a canned string.
  const networkLabel =
    backendStatus === "online" && nodeHealth
      ? `Fiber v${nodeHealth.version} · ${nodeHealth.channel_count} channel${nodeHealth.channel_count === 1 ? "" : "s"}`
      : backendStatus === "online"
        ? "Fiber API online · node unreachable"
        : backendStatus === "checking"
          ? "Connecting to the API…"
          : "API offline";

  return (
    <header className="relative z-30 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4 sm:px-8 sm:py-5">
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

      <div className="flex flex-wrap items-center gap-2.5">
        <div
          title={
            backendStatus === "online"
              ? `API ${publicApiBaseUrl}${nodeLatencyMs !== null ? ` (${nodeLatencyMs}ms)` : ""}`
              : `API unreachable at ${publicApiBaseUrl}`
          }
          className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#121620]/85 px-3.5 py-1.5 text-[12px] font-medium text-[#D6DCE8] sm:text-[12.5px]"
        >
          <span className="relative flex h-2 w-2 items-center justify-center">
            <span className={`inline-flex h-2 w-2 rounded-full ${networkDotColor}`} />
          </span>
          <span className="whitespace-nowrap">{networkLabel}</span>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setAddressInput(ckbAddress);
              setAddressError(null);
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
          </button>

          {walletOpen && (
            <div className="dashboard-panel absolute right-0 mt-2 w-[310px] rounded-2xl p-4 shadow-2xl sm:w-[340px]">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[13px] font-semibold text-white">
                  Vault wallet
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
                    CKB address pemilik vault
                  </label>
                  <input
                    id="ckb-address-input"
                    type="text"
                    value={addressInput}
                    onChange={(e) => setAddressInput(e.target.value)}
                    placeholder="ckt1q..."
                    className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 font-mono text-[12px] text-white placeholder:text-slate-500 focus:border-[#F6C958]/60 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Semua angka di dashboard dibaca dari API untuk alamat ini.
                    Wallet connector CCC belum dipasang di build ini.
                  </p>
                  {addressError && (
                    <p className="mt-1 text-[11.5px] text-red-300">{addressError}</p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full rounded-lg bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#0B0D12] hover:bg-slate-200"
                >
                  Simpan Alamat
                </button>
              </form>

              <p className="mt-3 border-t border-white/[0.07] pt-2.5 text-[11px] text-slate-400">
                API Endpoint:{" "}
                <span className="font-mono text-slate-300">{publicApiBaseUrl}</span>{" "}
                ({backendStatus})
              </p>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
