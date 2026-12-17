"use client";

import { useState } from "react";
import { AgentApiPanel } from "@/components/dashboard/connect/agent-api-panel";
import { DappPairingPanel } from "@/components/dashboard/connect/dapp-pairing-panel";
import { useDashboard } from "@/lib/dashboard/dashboard-context";

export function ConnectView() {
  const {
    apiBaseUrl,
    publicApiBaseUrl,
    backendStatus,
    cards,
    burnCard,
    settlementLogs,
    refreshAll,
    pairs,
    pairsError,
    pairApp,
    revokePair,
    sessionApiKeys,
  } = useDashboard();

  const [selectedCardId, setSelectedCardId] = useState<string>("");
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const handlePair = async (cardId: string, uri: string) => {
    const pair = await pairApp(cardId, uri);
    setNotice({
      tone: "success",
      text: `"${pair.domain}" is now paired with ${pair.card_label}.`,
    });
  };

  const handleRevoke = async (pairingId: string) => {
    const target = pairs.find((p) => p.pairing_id === pairingId);
    try {
      await revokePair(pairingId);
      setNotice({
        tone: "success",
        text: `"${target?.domain ?? pairingId}" revoked.`,
      });
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not revoke the pairing.",
      });
    }
  };

  const handleBurnCardKey = async (cardId: string) => {
    const target = cards.find((c) => c.card_id === cardId);
    try {
      const res = await burnCard(cardId);
      setNotice({
        tone: "success",
        text: `Key for "${target?.label || cardId}" revoked by burning the card. ${res.reclaimed_amount.toFixed(2)} RUSD returned.`,
      });
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not revoke the card key.",
      });
    }
  };

  const apiLogs = settlementLogs.filter(
    (entry) =>
      entry.type === "SETTLED" ||
      entry.type === "BLOCKED" ||
      entry.type === "FAILED" ||
      entry.type === "PENDING"
  );

  return (
    <div className="space-y-4">
      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-[13px] ${
            notice.tone === "error"
              ? "border-red-500/35 bg-red-500/10 text-red-200"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs opacity-80 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <DappPairingPanel
          cards={cards}
          pairs={pairs}
          error={pairsError}
          onPair={handlePair}
          onRevoke={handleRevoke}
        />

        <AgentApiPanel
          cards={cards}
          selectedCardId={selectedCardId}
          onSelectCard={setSelectedCardId}
          apiBaseUrl={apiBaseUrl}
          publicApiBaseUrl={publicApiBaseUrl}
          backendOnline={backendStatus === "online"}
          sessionApiKeys={sessionApiKeys}
          onBurnCard={handleBurnCardKey}
          onCharged={refreshAll}
          logs={apiLogs}
        />
      </div>
    </div>
  );
}
