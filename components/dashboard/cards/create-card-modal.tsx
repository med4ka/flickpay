"use client";

import { useState, type FormEvent } from "react";
import { CopyIcon } from "@/components/dashboard/dashboard-icons";
import type { CardThemeVariant, CreateCardRequest } from "@/lib/dashboard/types";

interface CreateCardModalProps {
  open: boolean;
  defaultCkbAddress: string;
  isDemoMode: boolean;
  onClose: () => void;
  onCreate: (
    payload: CreateCardRequest,
    variant: CardThemeVariant
  ) => Promise<{ card_id: string; api_key: string; is_demo?: boolean }>;
}

export function CreateCardModal({
  open,
  defaultCkbAddress,
  isDemoMode,
  onClose,
  onCreate,
}: CreateCardModalProps) {
  const [label, setLabel] = useState("");
  const [ckbAddress, setCkbAddress] = useState(defaultCkbAddress);
  const [spendCap, setSpendCap] = useState("10");
  const [expiresInHours, setExpiresInHours] = useState("24");
  const [variant, setVariant] = useState<CardThemeVariant>("blue");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    card_id: string;
    api_key: string;
    is_demo?: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleClose = () => {
    setErrorMsg(null);
    setCreatedResult(null);
    setCopied(false);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedCap = Number(spendCap);
    const parsedHours = Number(expiresInHours);
    const trimmedAddr = (ckbAddress || defaultCkbAddress).trim();

    if (!trimmedAddr) {
      setErrorMsg("Alamat CKB wajib diisi.");
      return;
    }
    if (!Number.isFinite(parsedCap) || parsedCap <= 0) {
      setErrorMsg("Spending limit harus lebih besar dari 0.");
      return;
    }
    if (!Number.isFinite(parsedHours) || parsedHours <= 0) {
      setErrorMsg("Masa berlaku (jam) harus lebih besar dari 0.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await onCreate(
        {
          ckb_address: trimmedAddr,
          label: label.trim() || "card",
          spend_cap: parsedCap,
          expires_in_hours: Math.round(parsedHours),
        },
        variant
      );
      setCreatedResult(result);
      setLabel("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal membuat kartu baru."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyKey = async () => {
    if (!createdResult) return;
    try {
      await navigator.clipboard.writeText(createdResult.api_key);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-card-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="dashboard-panel w-full max-w-[460px] rounded-2xl p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2
              id="create-card-title"
              className="text-[19px] font-bold text-white"
            >
              Create Flick Card
            </h2>
            <p className="mt-0.5 text-[12.5px] text-slate-400">
              {isDemoMode
                ? "Mode Demo aktif — kartu simulasi akan dibuat di browser."
                : "Kartu baru akan dibuat melalui POST /api/cards."}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:bg-white/[0.06] hover:text-white"
          >
            ✕
          </button>
        </div>

        {createdResult ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4">
              <p className="text-[13px] font-semibold text-emerald-300">
                Kartu berhasil dibuat!
                {createdResult.is_demo ? " (Demo Mode)" : ""}
              </p>
              <p className="mt-1 text-[12px] text-slate-300">
                Simpan API key berikut sekarang. Demi keamanan, backend hanya
                menampilkan key ini satu kali saja.
              </p>
            </div>

            <div>
              <span className="mb-1 block text-[11.5px] text-slate-400">
                Bearer API Key
              </span>
              <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#0B0D12] px-3 py-2.5">
                <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-[#F6C958]">
                  {createdResult.api_key}
                </code>
                <button
                  type="button"
                  onClick={handleCopyKey}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-white/[0.1]"
                >
                  <CopyIcon className="h-3.5 w-3.5" />
                  <span>{copied ? "Disalin" : "Copy"}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="w-full rounded-xl bg-white py-2.5 text-[14px] font-semibold text-[#0B0D12] hover:bg-slate-200"
            >
              Selesai
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="card-label"
                className="mb-1.5 block text-[12.5px] font-medium text-slate-300"
              >
                Nama Kartu / Agent
              </label>
              <input
                id="card-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Contoh: OpenClaw AI Agent"
                className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 text-[14px] text-white placeholder:text-slate-500 focus:border-[#F6C958]/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="card-cap"
                  className="mb-1.5 block text-[12.5px] font-medium text-slate-300"
                >
                  Spend Limit (RUSD)
                </label>
                <input
                  id="card-cap"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={spendCap}
                  onChange={(e) => setSpendCap(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 font-mono text-[14px] text-white focus:border-[#F6C958]/60 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="card-expiry"
                  className="mb-1.5 block text-[12.5px] font-medium text-slate-300"
                >
                  Masa Berlaku (Jam)
                </label>
                <input
                  id="card-expiry"
                  type="number"
                  min="1"
                  step="1"
                  value={expiresInHours}
                  onChange={(e) => setExpiresInHours(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 font-mono text-[14px] text-white focus:border-[#F6C958]/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="card-ckb-addr"
                className="mb-1.5 block text-[12.5px] font-medium text-slate-300"
              >
                CKB Address Pemilik Vault
              </label>
              <input
                id="card-ckb-addr"
                type="text"
                value={ckbAddress}
                onChange={(e) => setCkbAddress(e.target.value)}
                placeholder="ckt1q..."
                className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-2 font-mono text-[12px] text-slate-200 focus:border-[#F6C958]/60 focus:outline-none"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-[12.5px] font-medium text-slate-300">
                Desain Kartu
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "blue", name: "Electric Blue", dot: "bg-sky-400" },
                    { id: "copper", name: "Copper Gold", dot: "bg-amber-400" },
                    { id: "silver", name: "Silver Dark", dot: "bg-slate-300" },
                  ] as const
                ).map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setVariant(theme.id)}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-[12px] font-medium transition-colors ${
                      variant === theme.id
                        ? "border-[#F6C958] bg-[#F6C958]/10 text-white"
                        : "border-white/10 bg-[#0B0D12] text-slate-400 hover:text-white"
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 rounded-full ${theme.dot}`} />
                    <span>{theme.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <p className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-[12.5px] text-red-300">
                {errorMsg}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-[13.5px] font-medium text-slate-300 hover:bg-white/[0.05]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-white px-5 py-2.5 text-[13.5px] font-semibold text-[#0B0D12] hover:bg-slate-200 disabled:opacity-50"
              >
                {submitting ? "Membuat..." : "Create Card"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
