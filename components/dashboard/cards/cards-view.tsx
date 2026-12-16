"use client";

import { useState } from "react";
import { CardItem } from "@/components/dashboard/cards/card-item";
import { CreateCardModal } from "@/components/dashboard/cards/create-card-modal";
import { SettlementFeed } from "@/components/dashboard/cards/settlement-feed";
import { VaultIcon } from "@/components/dashboard/dashboard-icons";
import { useDashboard } from "@/lib/dashboard/dashboard-context";

export function CardsView() {
  const {
    ckbAddress,
    vaultBalance,
    isDemoMode,
    setIsDemoMode,
    backendStatus,
    cards,
    cardsLoading,
    cardsError,
    refreshCards,
    createCard,
    burnCard,
    settlementLogs,
  } = useDashboard();

  const [modalOpen, setModalOpen] = useState(false);
  const [burningCardId, setBurningCardId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const handleBurnCard = async (cardId: string) => {
    setBurningCardId(cardId);
    setStatusNotice(null);
    try {
      const res = await burnCard(cardId);
      setStatusNotice({
        tone: "success",
        text: `Kartu berhasil dibakar. ${res.reclaimed_amount.toFixed(2)} RUSD dikembalikan ke limit bebas.`,
      });
    } catch (err) {
      setStatusNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Gagal membakar kartu.",
      });
    } finally {
      setBurningCardId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Main Vault Summary Banner */}
      <section className="dashboard-panel flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-200">
            <VaultIcon className="h-7 w-7" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[12.5px] font-medium text-[#9BA5B9]">
                Main Vault:
              </p>
              {isDemoMode ? (
                <span className="rounded bg-[#F6C958]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#F6C958]">
                  Demo Balance
                </span>
              ) : (
                <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                  Vault RUSD
                </span>
              )}
              {backendStatus === "online" && !isDemoMode && (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-400">
                  Cards Live API
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[24px] font-bold tracking-[-0.02em] text-white tabular-nums sm:text-[26px]">
              {vaultBalance.toFixed(2)} RUSD
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {backendStatus === "online" && (
            <button
              type="button"
              onClick={() => void refreshCards()}
              disabled={cardsLoading}
              className="rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-[13px] font-medium text-slate-200 hover:bg-white/[0.08] disabled:opacity-50"
            >
              {cardsLoading ? "Memuat..." : "Refresh"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13.5px] font-semibold text-[#0B0D12] shadow-[0_2px_18px_rgba(255,255,255,0.14)] transition-all hover:bg-slate-100 active:scale-[0.98]"
          >
            <span className="text-[16px] leading-none">+</span>
            <span>Create Flick Card</span>
          </button>
        </div>
      </section>

      {statusNotice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-[13px] ${
            statusNotice.tone === "error"
              ? "border-red-500/35 bg-red-500/10 text-red-200"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
          }`}
        >
          <span>{statusNotice.text}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-xs opacity-80 hover:text-white"
          >
            Tutup
          </button>
        </div>
      )}

      {cardsError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-[13px] text-red-200">
          <span>Error memuat kartu: {cardsError}</span>
          <button
            type="button"
            onClick={() => void refreshCards()}
            className="rounded-lg border border-red-400/30 px-2.5 py-1 text-xs font-medium hover:bg-red-500/20"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-label="User Flick Cards" className="space-y-4">
          {cardsLoading && cards.length === 0 ? (
            <div className="dashboard-panel rounded-2xl p-8 text-center text-[13.5px] text-slate-400">
              Memuat daftar kartu dari server...
            </div>
          ) : cards.length === 0 ? (
            <div className="dashboard-panel rounded-2xl p-8 text-center">
              <p className="text-[15px] font-medium text-white">
                Belum ada Flick Card untuk alamat ini
              </p>
              <p className="mt-1 text-[13px] text-slate-400">
                Klik tombol &ldquo;+ Create Flick Card&rdquo; untuk membuat
                kartu baru melalui API, atau aktifkan Demo Mode untuk melihat
                contoh.
              </p>
              {!isDemoMode && (
                <button
                  type="button"
                  onClick={() => setIsDemoMode(true)}
                  className="mt-4 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-[12.5px] text-slate-200 hover:bg-white/[0.08]"
                >
                  Aktifkan Demo Mode
                </button>
              )}
            </div>
          ) : (
            cards.map((card) => (
              <CardItem
                key={card.card_id}
                card={card}
                onBurn={handleBurnCard}
                isBurning={burningCardId === card.card_id}
              />
            ))
          )}
        </section>

        <SettlementFeed
          entries={settlementLogs}
          hasDemoEntries={settlementLogs.some((item) => item.is_demo)}
        />
      </div>

      {/* Mounted only while open: that re-seeds the form's CKB address from the
          current wallet instead of the value it saw on the first render. */}
      {modalOpen && (
        <CreateCardModal
          open={modalOpen}
          defaultCkbAddress={ckbAddress}
          isDemoMode={isDemoMode || backendStatus !== "online"}
          onClose={() => setModalOpen(false)}
          onCreate={createCard}
        />
      )}
    </div>
  );
}
