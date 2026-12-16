"use client";

export type SwapStage = "idle" | "invoice_ready" | "awaiting_confirmation";

interface SwapStepperProps {
  method: "lightning" | "rusd" | "ckb";
  stage: SwapStage;
  isDemoPreview: boolean;
}

export function SwapStepper({
  method,
  stage,
  isDemoPreview,
}: SwapStepperProps) {
  const step1Label =
    method === "lightning"
      ? "1. LN Paid"
      : method === "rusd"
        ? "1. Fiber Invoice"
        : "1. CKB Deposit";

  const step2Label =
    method === "lightning"
      ? "2. CCH Atomic Swap"
      : method === "rusd"
        ? "2. Fiber Settlement"
        : "2. Vault Sync";

  const step3Label = "3. Credited as RUSD";

  // Step 3 is NEVER marked complete without real backend confirmation.
  const step1Done = stage === "invoice_ready" || stage === "awaiting_confirmation";
  const step2Active = stage === "awaiting_confirmation" || isDemoPreview;

  return (
    <div className="border-t border-white/[0.08] pt-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {/* Step 1 */}
        <div className="flex items-center gap-2.5">
          {step1Done || isDemoPreview ? (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-emerald-400 bg-emerald-500/15 text-[12px] text-emerald-400">
              ✓
            </span>
          ) : (
            <span className="h-6 w-6 shrink-0 rounded-full border border-white/25" />
          )}
          <span
            className={`text-[13.5px] font-medium ${
              step1Done || isDemoPreview ? "text-white" : "text-[#9BA5B9]"
            }`}
          >
            {step1Label}
          </span>
        </div>

        <div
          aria-hidden="true"
          className={`hidden h-[2px] flex-1 mx-3 rounded-full md:block ${
            step1Done || isDemoPreview ? "bg-emerald-500/70" : "bg-white/10"
          }`}
        />

        {/* Step 2 */}
        <div className="flex items-center gap-2.5">
          {step2Active ? (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#F6C958] bg-[#F6C958]/15">
              <span className="h-2 w-2 rounded-full bg-[#F6C958]" />
            </span>
          ) : (
            <span className="h-6 w-6 shrink-0 rounded-full border border-white/25" />
          )}
          <span
            className={`text-[13.5px] font-medium ${
              step2Active ? "text-white" : "text-[#9BA5B9]"
            }`}
          >
            {step2Label}
          </span>
        </div>

        <div
          aria-hidden="true"
          className="hidden h-[2px] flex-1 mx-3 rounded-full bg-white/15 md:block"
        />

        {/* Step 3 — always waiting until backend confirms credit */}
        <div className="flex items-center gap-2.5">
          <span className="h-6 w-6 shrink-0 rounded-full border border-white/25" />
          <span className="text-[13.5px] font-medium text-[#9BA5B9]">
            {step3Label}
          </span>
        </div>
      </div>

      <p className="mt-3 text-[11.5px] text-[#8D97AC]">
        {isDemoPreview
          ? "Demo Mode: status di atas hanya simulasi tampilan. Pembayaran nyata baru dianggap berhasil setelah konfirmasi backend."
          : "Status kredit otomatis menunggu konfirmasi backend (settlement listener belum aktif di build ini)."}
      </p>
    </div>
  );
}
