"use client";

import type { TopUpMethod } from "@/components/dashboard/top-up/topup-tabs";

export type TopupStage = "idle" | "awaiting_payment" | "paid" | "expired";

interface SwapStepperProps {
  method: TopUpMethod;
  stage: TopupStage;
}

const STEP_TITLES: Record<TopUpMethod, [string, string, string]> = {
  lightning: ["Invoice Fiber dibuat", "CCH menunggu BTC Lightning", "Vault dikredit"],
  rusd: ["Invoice Fiber dibuat", "Menunggu pembayaran Fiber", "Vault dikredit"],
  ckb: ["Deposit CKB", "Menunggu konfirmasi", "Vault dikredit"],
};

function Step({
  done,
  active,
  label,
}: {
  done: boolean;
  active: boolean;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      {done ? (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-emerald-400 bg-emerald-500/15 text-[12px] text-emerald-400">
          ✓
        </span>
      ) : active ? (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#F6C958] bg-[#F6C958]/15">
          <span className="h-2 w-2 rounded-full bg-[#F6C958]" />
        </span>
      ) : (
        <span className="h-6 w-6 shrink-0 rounded-full border border-white/25" />
      )}
      <span
        className={`text-[13.5px] font-medium ${
          done || active ? "text-white" : "text-[#9BA5B9]"
        }`}
      >
        {label}
      </span>
    </div>
  );
}

export function SwapStepper({ method, stage }: SwapStepperProps) {
  const [first, second, third] = STEP_TITLES[method];

  const invoiceReady = stage !== "idle";
  const paid = stage === "paid";
  const waiting = stage === "awaiting_payment";
  const expired = stage === "expired";

  return (
    <div className="border-t border-white/[0.08] pt-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Step done={invoiceReady} active={false} label={`1. ${first}`} />

        <div
          aria-hidden="true"
          className={`hidden h-[2px] flex-1 mx-3 rounded-full md:block ${
            invoiceReady ? "bg-emerald-500/70" : "bg-white/10"
          }`}
        />

        <Step done={paid} active={waiting} label={`2. ${second}`} />

        <div
          aria-hidden="true"
          className={`hidden h-[2px] flex-1 mx-3 rounded-full md:block ${
            paid ? "bg-emerald-500/70" : "bg-white/10"
          }`}
        />

        <Step done={paid} active={false} label={`3. ${third}`} />
      </div>

      <p className="mt-3 text-[11.5px] text-[#8D97AC]">
        {paid
          ? "Invoice dilaporkan Paid oleh node, jadi saldo vault sudah dikreditkan."
          : waiting
            ? "Invoice sudah dibuat. Halaman ini mengecek status invoice ke node tiap 5 detik; kredit vault terjadi setelah node melaporkan Paid."
            : expired
              ? "Invoice ini sudah Expired atau Cancelled, jadi tidak ada saldo yang dikreditkan."
              : "Belum ada invoice pada tab ini. Generate invoice dulu untuk memulai."}
      </p>
    </div>
  );
}
