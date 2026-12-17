"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { QrScanIcon } from "@/components/dashboard/dashboard-icons";
import type { DashboardCard, PairView } from "@/lib/dashboard/types";

interface DappPairingPanelProps {
  cards: DashboardCard[];
  pairs: PairView[];
  error: string | null;
  onPair: (cardId: string, pairingUri: string) => Promise<void>;
  onRevoke: (pairingId: string) => Promise<void>;
}

export function DappPairingPanel({
  cards,
  pairs,
  error,
  onPair,
  onRevoke,
}: DappPairingPanelProps) {
  const [pairingUri, setPairingUri] = useState("");
  const [cardId, setCardId] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);

  const activeCards = cards.filter((card) => card.status === "ACTIVE");
  const selectedCardId =
    activeCards.find((card) => card.card_id === cardId)?.card_id ??
    activeCards[0]?.card_id ??
    "";

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmed = pairingUri.trim();
    if (!trimmed) {
      setErrorMsg("Enter the dApp host or pairing URI first.");
      return;
    }
    if (!selectedCardId) {
      setErrorMsg("Create a Flick Card first; a pairing needs an ACTIVE card.");
      return;
    }

    setBusy(true);
    try {
      await onPair(selectedCardId, trimmed);
      setPairingUri("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not store the pairing.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="dashboard-panel flex flex-col justify-between rounded-2xl p-5 sm:p-6">
      <div>
        <h2 className="text-[20px] font-bold tracking-[-0.02em] text-white">
          Connect web / dApp
        </h2>

        <p className="mt-1 text-[12.5px] text-[#9BA5B9]">
          A pairing records which domain may charge through this card. No WebLN
          session is negotiated: the card token stays the only credential that can
          move money, and burning the card revokes every pairing on it.
        </p>

        {activeCards.length === 0 ? (
          <div className="mt-4 rounded-xl border border-[#F6C958]/25 bg-[#F6C958]/5 p-4">
            <p className="text-[13px] font-medium text-white">
              You need an ACTIVE card first
            </p>
            <p className="mt-1 text-[12px] text-[#9BA5B9]">
              Pairing binds a domain to a card, so create one on the Cards page
              and come back.
            </p>
            <Link
              href="/dashboard/cards"
              className="mt-3 inline-flex rounded-lg bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#0B0D12] hover:bg-slate-200"
            >
              Go to Cards
            </Link>
          </div>
        ) : (
          <form onSubmit={handleConnect} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="pair-card-select"
                className="mb-1.5 block text-[11.5px] text-slate-400"
              >
                Flick Card
              </label>
              <select
                id="pair-card-select"
                value={selectedCardId}
                onChange={(e) => setCardId(e.target.value)}
                className="w-full rounded-xl border border-white/[0.12] bg-[#0B0D12]/90 px-4 py-2.5 text-[13.5px] font-medium text-white focus:border-[#F6C958]/60 focus:outline-none"
              >
                {activeCards.map((card) => (
                  <option key={card.card_id} value={card.card_id}>
                    {card.label} · {card.remaining.toFixed(2)} {card.asset} left
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex items-center">
              <input
                type="text"
                value={pairingUri}
                onChange={(e) => setPairingUri(e.target.value)}
                placeholder="app.example.xyz or https://app.example.xyz?cap=4"
                aria-label="dApp pairing URI"
                className="w-full rounded-xl border border-white/[0.12] bg-[#0B0D12]/90 py-3 pr-11 pl-4 text-[13.5px] text-white placeholder:text-[#7C869B] focus:border-[#F6C958]/60 focus:outline-none"
              />
              <span className="absolute right-3 text-[#9BA5B9]">
                <QrScanIcon className="h-5 w-5" />
              </span>
            </div>

            {errorMsg && <p className="text-[12px] text-red-300">{errorMsg}</p>}
            {error && <p className="text-[12px] text-red-300">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-white py-3 text-[14.5px] font-semibold text-[#0B0D12] shadow-[0_2px_18px_rgba(255,255,255,0.12)] transition-all hover:bg-slate-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Saving…" : "Connect app"}
            </button>
          </form>
        )}

        <div className="mt-7">
          <h3 className="text-[16px] font-semibold text-white">
            Connected apps
          </h3>

          {pairs.length === 0 ? (
            <p className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-center text-[13px] text-slate-400">
              No dApp connected yet.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-white/[0.08]">
              {pairs.map((pair) => (
                <li
                  key={pair.pairing_id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                        pair.status === "CONNECTED"
                          ? "bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.75)]"
                          : "bg-slate-600"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-mono text-[14px] font-semibold text-white">
                          {pair.domain}
                        </p>
                        {pair.status === "REVOKED" && (
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-400">
                            Revoked
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12.5px] text-[#9BA5B9]">
                        {pair.card_label}
                      </p>
                      <p className="mt-0.5 text-[12.5px] font-medium text-slate-200 tabular-nums">
                        {pair.remaining_rusd.toFixed(2)} RUSD left
                      </p>
                    </div>
                  </div>

                  {pair.status === "CONNECTED" &&
                    (confirmRevokeId === pair.pairing_id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await onRevoke(pair.pairing_id);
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
                        onClick={() => setConfirmRevokeId(pair.pairing_id)}
                        className="shrink-0 rounded-lg border border-[#EA580C]/55 bg-[#EA580C]/10 px-3.5 py-1.5 text-[12.5px] font-medium text-[#FB923C] transition-colors hover:border-[#F97316] hover:bg-[#EA580C]/20"
                      >
                        Revoke
                      </button>
                    ))}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
