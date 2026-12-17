"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { CopyIcon } from "@/components/dashboard/dashboard-icons";

interface QrInvoiceBoxProps {
  title: string;
  invoiceString: string | null;
  unavailableText?: string;
}

function truncateInvoice(inv: string): string {
  if (inv.length <= 18) return inv;
  return `${inv.slice(0, 11)}...${inv.slice(-6)}`;
}

export function QrInvoiceBox({
  title,
  invoiceString,
  unavailableText,
}: QrInvoiceBoxProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!invoiceString) return;
    try {
      await navigator.clipboard.writeText(invoiceString);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  if (unavailableText) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-6 text-center">
        <p className="text-[14px] font-semibold text-white">{title}</p>
        <p className="mt-1.5 max-w-[280px] text-[12.5px] text-[#9BA5B9]">
          {unavailableText}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
      {/* Crisp white frame: an invoice QR has to stay scannable on dark UI. */}
      <div className="flex h-[184px] w-[184px] shrink-0 items-center justify-center rounded-xl bg-white p-3 shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
        {invoiceString ? (
          <QRCodeSVG
            value={invoiceString}
            size={160}
            level="L"
            marginSize={0}
            bgColor="#FFFFFF"
            fgColor="#0B0D12"
            title={`QR for ${title}`}
          />
        ) : (
          <div className="text-center text-[11px] font-medium text-slate-500">
            Generate invoice untuk QR
          </div>
        )}
      </div>

      {/* Invoice metadata + copy */}
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[16px] font-semibold text-white">{title}</h3>
        </div>

        {invoiceString ? (
          <div className="flex items-center gap-2.5">
            <code
              title={invoiceString}
              className="font-mono text-[14px] text-[#CBD5E1]"
            >
              {truncateInvoice(invoiceString)}
            </code>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy invoice string"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[12px] text-slate-300 transition-colors hover:bg-white/[0.1] hover:text-white"
            >
              <CopyIcon className="h-3.5 w-3.5" />
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
        ) : (
          <p className="text-[13px] text-[#9BA5B9]">
            Masukkan nominal lalu klik tombol Generate untuk membuat invoice.
          </p>
        )}
      </div>
    </div>
  );
}
