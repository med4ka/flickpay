"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  burnCardApi,
  createCardApi,
  fetchCards,
  fetchHealth,
  fetchNodeHealth,
  FlickPayApiError,
} from "@/lib/dashboard/api-client";
import {
  DEMO_CARDS,
  DEMO_CONNECTED_APPS,
  DEMO_SETTLEMENT_FEED,
} from "@/lib/dashboard/demo-data";
import type {
  BackendCard,
  CardThemeVariant,
  ConnectedAppItem,
  CreateCardRequest,
  DashboardCard,
  NodeHealthResponse,
  SettlementLogEntry,
} from "@/lib/dashboard/types";

export const DEFAULT_DEMO_CKB_ADDRESS =
  "ckb1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqt4352809f2a";

export const DEFAULT_API_BASE_URL =
  process.env.NEXT_PUBLIC_FLICKPAY_API_URL || "http://127.0.0.1:8099";

export type BackendConnectionState = "checking" | "online" | "offline";

const CARD_VARIANTS: CardThemeVariant[] = ["blue", "copper", "silver"];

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
    reclaimed_amount:
      card.status === "BURNED"
        ? Math.max(0, card.spend_cap - card.spent_amount - card.reserved_amount)
        : undefined,
    is_demo: false,
  };
}

export interface DashboardContextValue {
  ckbAddress: string;
  setCkbAddress: (address: string) => void;
  demoVaultBalance: number;
  isDemoMode: boolean;
  setIsDemoMode: (value: boolean) => void;
  apiBaseUrl: string;
  backendStatus: BackendConnectionState;
  setBackendStatus: (status: BackendConnectionState) => void;
  nodeLatencyMs: number | null;
  setNodeLatencyMs: (ms: number | null) => void;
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
  ) => Promise<{ card_id: string; api_key: string; is_demo?: boolean }>;
  burnCard: (cardId: string) => Promise<{ reclaimed_amount: number }>;
  settlementLogs: SettlementLogEntry[];
  addSettlementLog: (entry: SettlementLogEntry) => void;
  connectedApps: ConnectedAppItem[];
  connectDemoApp: (domain: string) => void;
  revokeDemoApp: (appId: string) => void;
  sessionApiKeys: Record<string, string>;
  registerSessionApiKey: (cardId: string, apiKey: string) => void;
  removeSessionApiKey: (cardId: string) => void;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function truncateAddress(address: string): string {
  const trimmed = address.trim();
  if (trimmed.length <= 14) return trimmed || "No wallet";
  return `${trimmed.slice(0, 5)}...${trimmed.slice(-4)}`;
}

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [ckbAddress, setCkbAddressState] = useState<string>(
    DEFAULT_DEMO_CKB_ADDRESS
  );
  const [isDemoMode, setIsDemoMode] = useState<boolean>(true);
  const [backendStatus, setBackendStatus] =
    useState<BackendConnectionState>("checking");
  const [nodeLatencyMs, setNodeLatencyMs] = useState<number | null>(null);
  const [nodeHealth, setNodeHealth] = useState<NodeHealthResponse | null>(null);
  const [nodeHealthError, setNodeHealthError] = useState<string | null>(null);

  const [liveCards, setLiveCards] = useState<DashboardCard[]>([]);
  const [demoCards, setDemoCards] = useState<DashboardCard[]>(DEMO_CARDS);
  const [cardThemeMap, setCardThemeMap] = useState<
    Record<string, CardThemeVariant>
  >({});
  const [cardsLoading, setCardsLoading] = useState<boolean>(false);
  const [cardsError, setCardsError] = useState<string | null>(null);

  const [sessionLogs, setSessionLogs] = useState<SettlementLogEntry[]>([]);
  const [demoApps, setDemoApps] =
    useState<ConnectedAppItem[]>(DEMO_CONNECTED_APPS);
  const [sessionApiKeys, setSessionApiKeys] = useState<Record<string, string>>(
    {}
  );

  const apiBaseUrl = DEFAULT_API_BASE_URL;

  const setCkbAddress = useCallback((address: string) => {
    setCkbAddressState(address.trim());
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

  const addSettlementLog = useCallback((entry: SettlementLogEntry) => {
    setSessionLogs((prev) => [entry, ...prev]);
  }, []);

  const loadNodeHealth = useCallback(async () => {
    try {
      const health = await fetchNodeHealth(apiBaseUrl);
      return { ok: true as const, health };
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
            err instanceof Error ? err.message : "Backend tidak terjangkau.",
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
      setIsDemoMode(false);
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

  const refreshCards = useCallback(async () => {
    if (!ckbAddress.trim()) {
      setLiveCards([]);
      return;
    }
    setCardsLoading(true);
    setCardsError(null);
    try {
      const rows = await fetchCards(apiBaseUrl, ckbAddress);
      setLiveCards(
        rows.map((card, idx) =>
          mapBackendCard(card, idx, cardThemeMap[card.card_id])
        )
      );
      setBackendStatus("online");
    } catch (err) {
      if (err instanceof FlickPayApiError && err.isNetworkError) {
        setBackendStatus("offline");
        setCardsError(null);
      } else {
        setCardsError(
          err instanceof Error ? err.message : "Gagal memuat daftar kartu."
        );
      }
    } finally {
      setCardsLoading(false);
    }
  }, [apiBaseUrl, ckbAddress, cardThemeMap]);

  useEffect(() => {
    let cancelled = false;
    loadNodeHealth().then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setNodeHealth(res.health);
        setNodeLatencyMs(res.health.latency_ms);
        setBackendStatus("online");
        setIsDemoMode(false);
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

  useEffect(() => {
    let cancelled = false;
    const addr = ckbAddress.trim();
    if (!addr) return;

    fetchCards(apiBaseUrl, addr)
      .then((rows) => {
        if (cancelled) return;
        setLiveCards(
          rows.map((card, idx) =>
            mapBackendCard(card, idx, cardThemeMap[card.card_id])
          )
        );
        setBackendStatus("online");
        setCardsError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof FlickPayApiError && err.isNetworkError) {
          setBackendStatus("offline");
          setCardsError(null);
        } else {
          setCardsError(
            err instanceof Error ? err.message : "Gagal memuat daftar kartu."
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, ckbAddress, cardThemeMap]);

  const createCard = useCallback(
    async (payload: CreateCardRequest, variant: CardThemeVariant) => {
      if (backendStatus === "online" && !isDemoMode) {
        const res = await createCardApi(apiBaseUrl, payload);
        setCardThemeMap((prev) => ({ ...prev, [res.card_id]: variant }));
        registerSessionApiKey(res.card_id, res.api_key);
        if (payload.ckb_address !== ckbAddress) {
          setCkbAddressState(payload.ckb_address);
        }
        await refreshCards();
        return { card_id: res.card_id, api_key: res.api_key, is_demo: false };
      }

      const randomSuffix = Math.floor(1000 + Math.random() * 9000).toString();
      const newId = `demo-card-${Date.now()}`;
      const demoKey = `flk_demo_${Math.random().toString(16).slice(2, 14)}${randomSuffix}`;

      const newDemoCard: DashboardCard = {
        card_id: newId,
        label: payload.label || "card",
        asset: "RUSD",
        status: "ACTIVE",
        spend_cap: payload.spend_cap,
        spent_amount: 0,
        reserved_amount: 0,
        remaining: payload.spend_cap,
        expires_at: new Date(
          Date.now() + payload.expires_in_hours * 3600 * 1000
        ).toISOString(),
        created_at: new Date().toISOString(),
        last_four: randomSuffix,
        variant,
        connection_label: "Demo Session Card",
        is_demo: true,
      };

      registerSessionApiKey(newId, demoKey);
      setDemoCards((prev) => [newDemoCard, ...prev]);
      return { card_id: newId, api_key: demoKey, is_demo: true };
    },
    [
      apiBaseUrl,
      backendStatus,
      ckbAddress,
      isDemoMode,
      refreshCards,
      registerSessionApiKey,
    ]
  );

  const burnCard = useCallback(
    async (cardId: string) => {
      const targetDemo = demoCards.find((c) => c.card_id === cardId);
      if (targetDemo?.is_demo || (isDemoMode && backendStatus !== "online")) {
        const reclaimed = targetDemo
          ? Math.max(
              0,
              targetDemo.spend_cap -
                targetDemo.spent_amount -
                targetDemo.reserved_amount
            )
          : 0;
        setDemoCards((prev) =>
          prev.map((c) =>
            c.card_id === cardId
              ? {
                  ...c,
                  status: "BURNED",
                  remaining: 0,
                  reclaimed_amount: reclaimed,
                }
              : c
          )
        );
        removeSessionApiKey(cardId);
        addSettlementLog({
          id: `tx-burn-${Date.now()}`,
          type: "BURNED",
          amount_rusd: reclaimed,
          note: `Card Burned · ${reclaimed.toFixed(2)} RUSD Returned`,
          created_at: new Date().toISOString(),
          is_demo: true,
        });
        return { reclaimed_amount: reclaimed };
      }

      const res = await burnCardApi(apiBaseUrl, cardId);
      removeSessionApiKey(cardId);
      addSettlementLog({
        id: `tx-burn-${Date.now()}`,
        type: "BURNED",
        amount_rusd: res.reclaimed_amount,
        note: `Card Burned · ${res.reclaimed_amount.toFixed(2)} RUSD Returned`,
        created_at: new Date().toISOString(),
        is_demo: false,
      });
      await refreshCards();
      return { reclaimed_amount: res.reclaimed_amount };
    },
    [
      addSettlementLog,
      apiBaseUrl,
      backendStatus,
      demoCards,
      isDemoMode,
      refreshCards,
      removeSessionApiKey,
    ]
  );

  const connectDemoApp = useCallback((domain: string) => {
    const newApp: ConnectedAppItem = {
      id: `demo-app-${Date.now()}`,
      domain,
      linked_label: "Simulated WebLN Session",
      remaining_rusd: 4.0,
      status: "ACTIVE",
      is_demo: true,
    };
    setDemoApps((prev) => [newApp, ...prev]);
  }, []);

  const revokeDemoApp = useCallback((appId: string) => {
    setDemoApps((prev) => prev.filter((a) => a.id !== appId));
  }, []);

  const cards = useMemo(() => {
    if (backendStatus === "online" && !isDemoMode) {
      return liveCards;
    }
    return isDemoMode ? demoCards : liveCards;
  }, [backendStatus, demoCards, isDemoMode, liveCards]);

  const settlementLogs = useMemo(() => {
    if (backendStatus === "online" && !isDemoMode) {
      return sessionLogs;
    }
    return isDemoMode ? [...sessionLogs, ...DEMO_SETTLEMENT_FEED] : sessionLogs;
  }, [backendStatus, isDemoMode, sessionLogs]);

  const connectedApps = useMemo(() => {
    return demoApps;
  }, [demoApps]);

  const value = useMemo<DashboardContextValue>(
    () => ({
      ckbAddress,
      setCkbAddress,
      demoVaultBalance: 420.0,
      isDemoMode,
      setIsDemoMode,
      apiBaseUrl,
      backendStatus,
      setBackendStatus,
      nodeLatencyMs,
      setNodeLatencyMs,
      nodeHealth,
      nodeHealthError,
      refreshNodeHealth,
      cards,
      cardsLoading,
      cardsError,
      refreshCards,
      createCard,
      burnCard,
      settlementLogs,
      addSettlementLog,
      connectedApps,
      connectDemoApp,
      revokeDemoApp,
      sessionApiKeys,
      registerSessionApiKey,
      removeSessionApiKey,
    }),
    [
      ckbAddress,
      setCkbAddress,
      isDemoMode,
      apiBaseUrl,
      backendStatus,
      nodeLatencyMs,
      nodeHealth,
      nodeHealthError,
      refreshNodeHealth,
      cards,
      cardsLoading,
      cardsError,
      refreshCards,
      createCard,
      burnCard,
      settlementLogs,
      addSettlementLog,
      connectedApps,
      connectDemoApp,
      revokeDemoApp,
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
