"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  burnCardApi,
  createCardApi,
  fetchCards,
  fetchHealth,
  fetchNodeHealth,
  fetchPairs,
  fetchTopups,
  fetchVault,
  pairAppApi,
  revokePairApi,
  FlickPayApiError,
} from "@/lib/dashboard/api-client";
import { ledgerToEntry } from "@/lib/dashboard/ledger";
import type {
  BackendCard,
  CardThemeVariant,
  CreateCardRequest,
  DashboardCard,
  NodeHealthResponse,
  PairView,
  SettlementLogEntry,
  TopupView,
  VaultResponse,
} from "@/lib/dashboard/types";

// Empty means "same origin": the browser calls /api/* and the Next.js rewrite
// forwards it to the Go API, so no CORS preflight is involved.
export const API_BASE_URL = process.env.NEXT_PUBLIC_FLICKPAY_API_URL || "";

// What the Connect panel shows as the endpoint an external agent should call.
export const PUBLIC_API_BASE_URL =
  process.env.NEXT_PUBLIC_FLICKPAY_API_URL || "http://127.0.0.1:8099";

// The API has no push channel, so the dashboard re-reads the ledger on a timer.
// Five seconds keeps a charge made from cURL visible without hammering the node.
const REFRESH_INTERVAL_MS = 5000;

export type BackendConnectionState = "checking" | "online" | "offline";

const CARD_VARIANTS: CardThemeVariant[] = ["blue", "copper", "silver"];

// The wallet address survives a reload: it is the only thing the dashboard has
// to remember, and losing it made every page refresh look like an empty account.
const WALLET_KEY = "flickpay.wallet";
const walletListeners = new Set<() => void>();

function notifyWallet() {
  for (const listener of walletListeners) listener();
}

function subscribeWallet(onChange: () => void) {
  walletListeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    walletListeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readWallet(): string {
  try {
    return window.localStorage.getItem(WALLET_KEY) ?? "";
  } catch {
    return "";
  }
}

function writeWallet(value: string) {
  try {
    if (value) {
      window.localStorage.setItem(WALLET_KEY, value);
    } else {
      window.localStorage.removeItem(WALLET_KEY);
    }
  } catch {
    // Private mode: keep the value in memory only.
  }
}

function mapBackendCard(
  card: BackendCard,
  index: number,
  preferredVariant?: CardThemeVariant
): DashboardCard {
  const cleanId = card.card_id.replace(/-/g, "");
  const lastFour = cleanId.slice(-4).toUpperCase() || "0000";
  const variant =
    card.status === "BURNED"
      ? "silver"
      : preferredVariant || CARD_VARIANTS[index % 2];

  return {
    ...card,
    last_four: lastFour,
    variant,
    connection_label:
      card.status === "BURNED"
        ? "Revoked & Reclaimed"
        : `Card ID: ${card.card_id.slice(0, 8)}...`,
  };
}

export interface DashboardContextValue {
  ckbAddress: string;
  setCkbAddress: (address: string) => void;
  /** Vault balance in RUSD, read from the API (credited by settled top-ups). */
  vaultBalance: number;
  vault: VaultResponse | null;
  refreshVault: () => Promise<void>;
  /** Reloads vault, cards, top-ups and pairings in one pass. */
  refreshAll: () => Promise<void>;
  apiBaseUrl: string;
  publicApiBaseUrl: string;
  backendStatus: BackendConnectionState;
  nodeLatencyMs: number | null;
  nodeHealth: NodeHealthResponse | null;
  nodeHealthError: string | null;
  refreshNodeHealth: () => Promise<void>;
  cards: DashboardCard[];
  cardsLoading: boolean;
  cardsError: string | null;
  refreshCards: () => Promise<void>;
  createCard: (
    payload: CreateCardRequest,
    variant: CardThemeVariant
  ) => Promise<{ card_id: string; api_key: string }>;
  burnCard: (cardId: string) => Promise<{ reclaimed_amount: number }>;
  settlementLogs: SettlementLogEntry[];
  topups: TopupView[];
  topupError: string | null;
  refreshTopups: () => Promise<void>;
  pairs: PairView[];
  pairsError: string | null;
  refreshPairs: () => Promise<void>;
  pairApp: (cardId: string, pairingUri: string) => Promise<PairView>;
  revokePair: (pairingId: string) => Promise<PairView>;
  sessionApiKeys: Record<string, string>;
  registerSessionApiKey: (cardId: string, apiKey: string) => void;
  removeSessionApiKey: (cardId: string) => void;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function truncateAddress(address: string): string {
  const trimmed = address.trim();
  if (!trimmed) return "No wallet";
  if (trimmed.length <= 14) return trimmed;
  return `${trimmed.slice(0, 5)}...${trimmed.slice(-4)}`;
}

export function DashboardProvider({ children }: { children: ReactNode }) {
  // No placeholder wallet: every number on the page belongs to an address the
  // user actually typed, so the empty state is the honest default. The value is
  // read through useSyncExternalStore so the server renders the empty state and
  // the client picks up the stored address without a hydration mismatch.
  const ckbAddress = useSyncExternalStore(
    subscribeWallet,
    readWallet,
    () => ""
  );
  const [backendStatus, setBackendStatus] =
    useState<BackendConnectionState>("checking");
  const [nodeLatencyMs, setNodeLatencyMs] = useState<number | null>(null);
  const [nodeHealth, setNodeHealth] = useState<NodeHealthResponse | null>(null);
  const [nodeHealthError, setNodeHealthError] = useState<string | null>(null);

  const [liveCards, setLiveCards] = useState<DashboardCard[]>([]);
  const [cardThemeMap, setCardThemeMap] = useState<
    Record<string, CardThemeVariant>
  >({});
  const [cardsLoading, setCardsLoading] = useState<boolean>(false);
  const [cardsError, setCardsError] = useState<string | null>(null);

  const [vault, setVault] = useState<VaultResponse | null>(null);
  const [topups, setTopups] = useState<TopupView[]>([]);
  const [topupError, setTopupError] = useState<string | null>(null);
  const [pairs, setPairs] = useState<PairView[]>([]);
  const [pairsError, setPairsError] = useState<string | null>(null);
  const [sessionApiKeys, setSessionApiKeys] = useState<Record<string, string>>(
    {}
  );

  const apiBaseUrl = API_BASE_URL;
  const publicApiBaseUrl = PUBLIC_API_BASE_URL;

  const setCkbAddress = useCallback((address: string) => {
    const next = address.trim();
    writeWallet(next);
    notifyWallet();
    // Clearing here (an event, not an effect) keeps a previous wallet's rows
    // from lingering under an empty address.
    if (!next) {
      setLiveCards([]);
      setVault(null);
      setTopups([]);
      setPairs([]);
    }
  }, []);

  const registerSessionApiKey = useCallback((cardId: string, apiKey: string) => {
    setSessionApiKeys((prev) => ({ ...prev, [cardId]: apiKey }));
  }, []);

  const removeSessionApiKey = useCallback((cardId: string) => {
    setSessionApiKeys((prev) => {
      if (!(cardId in prev)) return prev;
      const next = { ...prev };
      delete next[cardId];
      return next;
    });
  }, []);

  const loadCards = useCallback(
    async (address: string): Promise<DashboardCard[]> => {
      const rows = await fetchCards(apiBaseUrl, address);
      return rows.map((card, idx) =>
        mapBackendCard(card, idx, cardThemeMap[card.card_id])
      );
    },
    [apiBaseUrl, cardThemeMap]
  );

  const refreshCards = useCallback(async () => {
    if (!ckbAddress) {
      setLiveCards([]);
      return;
    }
    setCardsLoading(true);
    setCardsError(null);
    try {
      setLiveCards(await loadCards(ckbAddress));
      setBackendStatus("online");
    } catch (err) {
      if (err instanceof FlickPayApiError && err.isNetworkError) {
        setBackendStatus("offline");
        setCardsError(null);
      } else {
        setCardsError(
          err instanceof Error ? err.message : "Could not load the card list."
        );
      }
    } finally {
      setCardsLoading(false);
    }
  }, [ckbAddress, loadCards]);

  const refreshVault = useCallback(async () => {
    if (!ckbAddress) {
      setVault(null);
      return;
    }
    try {
      setVault(await fetchVault(apiBaseUrl, ckbAddress));
      setBackendStatus("online");
    } catch (err) {
      if (err instanceof FlickPayApiError && err.isNetworkError) {
        setBackendStatus("offline");
      }
      setVault(null);
    }
  }, [apiBaseUrl, ckbAddress]);

  const refreshTopups = useCallback(async () => {
    if (!ckbAddress) {
      setTopups([]);
      return;
    }
    try {
      setTopups(await fetchTopups(apiBaseUrl, ckbAddress));
      setTopupError(null);
    } catch (err) {
      if (err instanceof FlickPayApiError && err.isNetworkError) {
        setBackendStatus("offline");
      }
      setTopupError(
        err instanceof Error ? err.message : "Could not load the top-up list."
      );
    }
  }, [apiBaseUrl, ckbAddress]);

  const refreshPairs = useCallback(async () => {
    if (!ckbAddress) {
      setPairs([]);
      return;
    }
    try {
      setPairs(await fetchPairs(apiBaseUrl, ckbAddress));
      setPairsError(null);
    } catch (err) {
      if (err instanceof FlickPayApiError && err.isNetworkError) {
        setBackendStatus("offline");
      }
      setPairsError(
        err instanceof Error ? err.message : "Could not load the pairing list."
      );
    }
  }, [apiBaseUrl, ckbAddress]);

  const refreshAll = useCallback(async () => {
    if (!ckbAddress) return;
    await Promise.all([
      refreshVault(),
      refreshCards(),
      refreshTopups(),
      refreshPairs(),
    ]);
  }, [ckbAddress, refreshCards, refreshPairs, refreshTopups, refreshVault]);

  const loadNodeHealth = useCallback(async () => {
    try {
      return { ok: true as const, health: await fetchNodeHealth(apiBaseUrl) };
    } catch (err) {
      if (err instanceof FlickPayApiError && !err.isNetworkError) {
        return {
          ok: false as const,
          serverOnline: true,
          error: `${err.code}: ${err.message}`,
        };
      }
      try {
        await fetchHealth(apiBaseUrl);
        return { ok: false as const, serverOnline: true, error: null };
      } catch {
        return {
          ok: false as const,
          serverOnline: false,
          error:
            err instanceof Error ? err.message : "The backend is unreachable.",
        };
      }
    }
  }, [apiBaseUrl]);

  const refreshNodeHealth = useCallback(async () => {
    setNodeHealthError(null);
    const res = await loadNodeHealth();
    if (res.ok) {
      setNodeHealth(res.health);
      setNodeLatencyMs(res.health.latency_ms);
      setBackendStatus("online");
    } else if (res.serverOnline) {
      setBackendStatus("online");
      setNodeHealth(null);
      setNodeHealthError(res.error);
    } else {
      setBackendStatus("offline");
      setNodeHealth(null);
      setNodeLatencyMs(null);
      setNodeHealthError(res.error);
    }
  }, [loadNodeHealth]);

  // Node health on mount: it decides whether the API box is reachable at all.
  useEffect(() => {
    let cancelled = false;
    loadNodeHealth().then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setNodeHealth(res.health);
        setNodeLatencyMs(res.health.latency_ms);
        setBackendStatus("online");
        setNodeHealthError(null);
      } else if (res.serverOnline) {
        setBackendStatus("online");
        setNodeHealth(null);
        setNodeHealthError(res.error);
      } else {
        setBackendStatus("offline");
        setNodeHealth(null);
        setNodeLatencyMs(null);
        setNodeHealthError(res.error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [loadNodeHealth]);

  // Poll only while an address is set; the timer is what makes the settlement
  // feed pick up a charge that came from cURL instead of this browser.
  useEffect(() => {
    if (!ckbAddress) return;

    let cancelled = false;
    const tick = async () => {
      if (cancelled) return;
      await refreshAll();
    };

    void tick();
    const timer = setInterval(tick, REFRESH_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [ckbAddress, refreshAll]);

  const createCard = useCallback(
    async (payload: CreateCardRequest, variant: CardThemeVariant) => {
      const res = await createCardApi(apiBaseUrl, payload);
      setCardThemeMap((prev) => ({ ...prev, [res.card_id]: variant }));
      registerSessionApiKey(res.card_id, res.api_key);
      if (payload.ckb_address !== ckbAddress) {
        setCkbAddress(payload.ckb_address);
      }
      await refreshAll();
      return { card_id: res.card_id, api_key: res.api_key };
    },
    [apiBaseUrl, ckbAddress, refreshAll, registerSessionApiKey, setCkbAddress]
  );

  const burnCard = useCallback(
    async (cardId: string) => {
      const res = await burnCardApi(apiBaseUrl, cardId);
      removeSessionApiKey(cardId);
      await refreshAll();
      return { reclaimed_amount: res.reclaimed_amount };
    },
    [apiBaseUrl, refreshAll, removeSessionApiKey]
  );

  const pairApp = useCallback(
    async (cardId: string, pairingUri: string) => {
      const pair = await pairAppApi(apiBaseUrl, cardId, pairingUri);
      await refreshPairs();
      return pair;
    },
    [apiBaseUrl, refreshPairs]
  );

  const revokePair = useCallback(
    async (pairingId: string) => {
      const pair = await revokePairApi(apiBaseUrl, pairingId);
      await refreshPairs();
      return pair;
    },
    [apiBaseUrl, refreshPairs]
  );

  const settlementLogs = useMemo(() => {
    if (!vault) return [];
    return vault.ledger
      .map(ledgerToEntry)
      .filter((entry): entry is SettlementLogEntry => entry !== null);
  }, [vault]);

  const vaultBalance = vault?.vault_rusd_balance ?? 0;

  const value = useMemo<DashboardContextValue>(
    () => ({
      ckbAddress,
      setCkbAddress,
      vaultBalance,
      vault,
      refreshVault,
      refreshAll,
      apiBaseUrl,
      publicApiBaseUrl,
      backendStatus,
      nodeLatencyMs,
      nodeHealth,
      nodeHealthError,
      refreshNodeHealth,
      cards: liveCards,
      cardsLoading,
      cardsError,
      refreshCards,
      createCard,
      burnCard,
      settlementLogs,
      topups,
      topupError,
      refreshTopups,
      pairs,
      pairsError,
      refreshPairs,
      pairApp,
      revokePair,
      sessionApiKeys,
      registerSessionApiKey,
      removeSessionApiKey,
    }),
    [
      ckbAddress,
      setCkbAddress,
      vaultBalance,
      vault,
      refreshVault,
      refreshAll,
      apiBaseUrl,
      publicApiBaseUrl,
      backendStatus,
      nodeLatencyMs,
      nodeHealth,
      nodeHealthError,
      refreshNodeHealth,
      liveCards,
      cardsLoading,
      cardsError,
      refreshCards,
      createCard,
      burnCard,
      settlementLogs,
      topups,
      topupError,
      refreshTopups,
      pairs,
      pairsError,
      refreshPairs,
      pairApp,
      revokePair,
      sessionApiKeys,
      registerSessionApiKey,
      removeSessionApiKey,
    ]
  );

  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard(): DashboardContextValue {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error("useDashboard must be used inside DashboardProvider");
  }
  return ctx;
}
