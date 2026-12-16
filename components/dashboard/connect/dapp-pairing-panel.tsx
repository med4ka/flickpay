"use client";

import { useState, type FormEvent } from "react";
import { QrScanIcon } from "@/components/dashboard/dashboard-icons";
import type { ConnectedAppItem } from "@/lib/dashboard/types";

interface DappPairingPanelProps {
  apps: ConnectedAppItem[];
  onConnectApp: (uri: string) => void;
  onRevokeApp: (appId: string) => void;
}

export function DappPairingPanel({
  apps,
  onConnectApp,
  onRevokeApp,
}: DappPairingPanelProps) {
  const [pairingUri, setPairingUri] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);

  const handleConnect = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = pairingUri.trim();
    if (!trimmed) {
      setErrorMsg("Masukkan dApp Pairing URI atau WebLN URI terlebih dahulu.");
      return;
    }
    if (trimmed.length < 6) {
      setErrorMsg("Format Pairing URI terlalu pendek.");
      return;
    }
    onConnectApp(trimmed);
    setPairingUri("");
  };

  const handleInsertSampleUri = () => {
    setErrorMsg(null);
    setPairingUri("webln://app.neural-arcade.xyz?cap=4.00&asset=RUSD");
  };

  return (
    <section className="dashboard-panel flex flex-col justify-between rounded-2xl p-5 sm:p-6">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[20px] font-bold tracking-[-0.02em] text-white">
            Connect Web / dApp
          </h2>
          <span className="rounded bg-[#F6C958]/15 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-[#F6C958]">
            Demo Mode
          </span>
        </div>

        <p className="mt-1 text-[12.5px] text-[#9BA5B9]">
          Pairing WebLN / dApp belum memiliki endpoint backend, sehingga aksi di
          panel ini berjalan sebagai simulasi frontend.
        </p>

        {/* Pairing URI Form */}
        <form onSubmit={handleConnect} className="mt-4 space-y-3">
          <div className="relative flex items-center">
            <input
              type="text"
              value={pairingUri}
              onChange={(e) => setPairingUri(e.target.value)}
              placeholder="Paste dApp Pairing URI or Scan Fiber WebLN QR"
              aria-label="dApp Pairing URI"
              className="w-full rounded-xl border border-white/[0.12] bg-[#0B0D12]/90 py-3 pr-11 pl-4 text-[13.5px] text-white placeholder:text-[#7C869B] focus:border-[#F6C958]/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleInsertSampleUri}
              title="Isi contoh Pairing URI untuk simulasi"
              className="absolute right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9BA5B9] transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <QrScanIcon className="h-5 w-5" />
            </button>
          </div>

          {errorMsg && (
            <p className="text-[12px] text-red-300">{errorMsg}</p>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-white py-3 text-[14.5px] font-semibold text-[#0B0D12] shadow-[0_2px_18px_rgba(255,255,255,0.12)] transition-all hover:bg-slate-100 active:scale-[0.99]"
          >
            Connect App
          </button>
        </form>

        {/* Connected Apps List */}
        <div className="mt-7">
          <h3 className="text-[16px] font-semibold text-white">
            Connected Apps
          </h3>

          {apps.length === 0 ? (
            <p className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-center text-[13px] text-slate-400">
              Belum ada Web / dApp yang terhubung.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-white/[0.08]">
              {apps.map((app) => (
                <li
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.75)]" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-mono text-[14px] font-semibold text-white">
                          {app.domain}
                        </p>
                        {app.is_demo && (
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-400">
                            Demo
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12.5px] text-[#9BA5B9]">
                        {app.linked_label}
                      </p>
                      <p className="mt-0.5 text-[12.5px] font-medium text-slate-200 tabular-nums">
                        {app.remaining_rusd.toFixed(2)} RUSD left
                      </p>
                    </div>
                  </div>

                  {confirmRevokeId === app.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onRevokeApp(app.id);
                          setConfirmRevokeId(null);
                        }}
                        className="rounded-lg bg-[#EA580C] px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#DC2626]"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRevokeId(null)}
                        className="rounded-lg border border-white/15 px-2.5 py-1.5 text-[12px] text-slate-300 hover:bg-white/[0.06]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRevokeId(app.id)}
                      className="shrink-0 rounded-lg border border-[#EA580C]/55 bg-[#EA580C]/10 px-3.5 py-1.5 text-[12.5px] font-medium text-[#FB923C] transition-colors hover:border-[#F97316] hover:bg-[#EA580C]/20"
                    >
                      Revoke / Burn
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
