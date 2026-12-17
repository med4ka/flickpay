"use client";

import { useState, type FormEvent } from "react";
import { WalletIcon } from "@/components/dashboard/dashboard-icons";
import { useDashboard } from "@/lib/dashboard/dashboard-context";

/**
 * The dashboard is address-driven: without one, every page is empty. This banner
 * is the primary way in, so the dashboard never looks broken on first open.
 */
export function WalletGate() {
  const { ckbAddress, setCkbAddress, backendStatus, publicApiBaseUrl } =
    useDashboard();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (ckbAddress) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = value.trim();
    if (!next) {
      setError("Enter a CKB address to load its vault.");
      return;
    }
    setError(null);
    setCkbAddress(next);
  };

  return (
    <section className="dashboard-panel mb-5 rounded-2xl border-[#F6C958]/25 p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-200">
            <WalletIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[15.5px] font-semibold text-white">
              Set a vault wallet to begin
            </h2>
            <p className="mt-0.5 max-w-[560px] text-[12.5px] text-[#9BA5B9]">
              Enter the CKB address that owns the vault. Cards, the vault
              balance, top-up invoices and dApp pairings are all read from the
              API for that address.
            </p>
          </div>
        </div>

        <form onSubmit={submit} className="w-full lg:w-[420px]">
          <div className="flex gap-2">
            <input
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="ckt1q..."
              aria-label="Vault CKB address"
              className="min-w-0 flex-1 rounded-xl border border-white/12 bg-[#0B0D12] px-3 py-2 font-mono text-[12.5px] text-white placeholder:text-slate-500 focus:border-[#F6C958]/60 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-white px-4 py-2 text-[13px] font-semibold text-[#0B0D12] hover:bg-slate-200"
            >
              Load vault
            </button>
          </div>
          {error && <p className="mt-1.5 text-[11.5px] text-red-300">{error}</p>}
          <p className="mt-1.5 text-[11px] text-slate-500">
            API {publicApiBaseUrl} · {backendStatus}. Any string works on this
            devnet; a wallet connector is not wired yet.
          </p>
        </form>
      </div>
    </section>
  );
}
