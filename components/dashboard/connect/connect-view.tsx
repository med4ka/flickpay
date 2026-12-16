"use client";

import { useState } from "react";
import { AgentApiPanel } from "@/components/dashboard/connect/agent-api-panel";
import { DappPairingPanel } from "@/components/dashboard/connect/dapp-pairing-panel";
import { useDashboard } from "@/lib/dashboard/dashboard-context";

function parseDomainFromUri(uri: string): string {
  try {
    const normalized = uri.includes("://") ? uri : `https://${uri}`;
    const url = new URL(normalized);
    return url.host || uri.slice(0, 28);
  } catch {
    return uri.slice(0, 28);
  }
}

export function ConnectView() {
  const {
    apiBaseUrl,
    publicApiBaseUrl,
    backendStatus,
    cards,
    burnCard,
    settlementLogs,
    refreshVault,
    connectedApps,
    connectDemoApp,
    revokeDemoApp,
    sessionApiKeys,
  } = useDashboard();

  const [selectedCardId, setSelectedCardId] = useState<string>("");
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const handleConnectApp = (uri: string) => {
    const domain = parseDomainFromUri(uri);
    connectDemoApp(domain);
    setNotice({
      tone: "success",
      text: `Simulasi koneksi untuk "${domain}" berhasil ditambahkan (Demo Mode).`,
    });
  };

  const handleRevokeApp = (appId: string) => {
    const target = connectedApps.find((a) => a.id === appId);
    revokeDemoApp(appId);
    if (target) {
      setNotice({
        tone: "success",
        text: `Koneksi "${target.domain}" dicabut (Demo Mode).`,
      });
    }
  };

  const handleBurnCardKey = async (cardId: string) => {
    const target = cards.find((c) => c.card_id === cardId);
    try {
      const res = await burnCard(cardId);
      setNotice({
        tone: "success",
        text: `Key untuk "${target?.label || cardId}" dicabut (Burned). ${res.reclaimed_amount.toFixed(2)} RUSD dikembalikan.`,
      });
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Gagal mencabut key kartu.",
      });
    }
  };

  const apiLogs = settlementLogs.filter(
    (entry) => entry.type === "SETTLED" || entry.type === "BLOCKED" || entry.type === "PENDING"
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
            Tutup
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <DappPairingPanel
          apps={connectedApps}
          onConnectApp={handleConnectApp}
          onRevokeApp={handleRevokeApp}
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
          onCharged={refreshVault}
          logs={apiLogs}
        />
      </div>
    </div>
  );
}
