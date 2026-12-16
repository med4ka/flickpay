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
  fetchVault,
  FlickPayApiError,
} from "@/lib/dashboard/api-client";
import {
  DEMO_CARDS,
  DEMO_CONNECTED_APPS,
  DEMO_SETTLEMENT_FEED,
} from "@/lib/dashboard/demo-data";
import { ledgerToEntry } from "@/lib/dashboard/ledger";
import type {
  BackendCard,
  CardThemeVariant,
  ConnectedAppItem,
  CreateCardRequest,
  DashboardCard,
  NodeHealthResponse,
  SettlementLogEntry,
  VaultResponse,
} from "@/lib/dashboard/types";

export const DEFAULT_DEMO_CKB_ADDRESS =
  "ckb1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqt4352809f2a";

// Empty means "same origin": the browser calls /api/* and the Next.js rewrite
// forwards it to the Go API, so no CORS preflight is involved.
export const DEFAULT_API_BASE_URL =
  process.env.NEXT_PUBLIC_FLICKPAY_API_URL || "";

// What the Connect panel shows as the endpoint an external agent should call.
// With the rewrite in place the API is reachable at the same origin, but the
// default value keeps the local dev URL visible before the first request.
export const PUBLIC_API_BASE_URL =
  process.env.NEXT_PUBLIC_FLICKPAY_API_URL || "http://127.0.0.1:8099";

export const DEMO_VAULT_BALANCE = 420.0;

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
  /** Vault balance in RUSD: the API value when live, the demo value in Demo Mode. */
  vaultBalance: number;
  vault: VaultResponse | null;
  refreshVault: () => Promise<void>;
  isDemoMode: boolean;
  setIsDemoMode: (value: boolean) => void;
  apiBaseUrl: string;
  publicApiBaseUrl: string;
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
  // Demo Mode is opt-in: the live API is the default view.
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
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

  const [vault, setVault] = useState<VaultResponse | null>(null);
  const [demoApps, setDemoApps] =
    useState<ConnectedAppItem[]>(DEMO_CONNECTED_APPS);
  const [sessionApiKeys, setSessionApiKeys] = useState<Record<string, string>>(
    {}
  );

  const apiBaseUrl = DEFAULT_API_BASE_URL;
  const publicApiBaseUrl = PUBLIC_API_BASE_URL;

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

  const refreshVault = useCallback(async () => {
    const addr = ckbAddress.trim();
    if (!addr) {
      setVault(null);
      return;
    }
    try {
      setVault(await fetchVault(apiBaseUrl, addr));
      setBackendStatus("online");
    } catch (err) {
      if (err instanceof FlickPayApiError && err.isNetworkError) {
        setBackendStatus("offline");
      }
      setVault(null);
    }
  }, [apiBaseUrl, ckbAddress]);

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

    fetchVault(apiBaseUrl, addr)
      .then((res) => {
        if (cancelled) return;
        setVault(res);
      })
      .catch(() => {
        if (cancelled) return;
        setVault(null);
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
        await refreshVault();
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
      refreshVault,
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
        return { reclaimed_amount: reclaimed };
      }

      const res = await burnCardApi(apiBaseUrl, cardId);
      removeSessionApiKey(cardId);
      await refreshCards();
      await refreshVault();
      return { reclaimed_amount: res.reclaimed_amount };
    },
    [
      apiBaseUrl,
      backendStatus,
      demoCards,
      isDemoMode,
      refreshCards,
      refreshVault,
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
    if (isDemoMode) return demoCards;
    return liveCards;
  }, [demoCards, isDemoMode, liveCards]);

  // The live feed is the ledger the API returns; the demo feed is sample data.
  const settlementLogs = useMemo(() => {
    if (isDemoMode) return DEMO_SETTLEMENT_FEED;
    if (!vault) return [];
    return vault.ledger
      .map(ledgerToEntry)
      .filter((entry): entry is SettlementLogEntry => entry !== null);
  }, [isDemoMode, vault]);

  const vaultBalance = isDemoMode
    ? DEMO_VAULT_BALANCE
    : (vault?.vault_rusd_balance ?? 0);

  const connectedApps = useMemo(() => {
    return demoApps;
  }, [demoApps]);

  const value = useMemo<DashboardContextValue>(
    () => ({
      ckbAddress,
      setCkbAddress,
      vaultBalance,
      vault,
      refreshVault,
      isDemoMode,
      setIsDemoMode,
      apiBaseUrl,
      publicApiBaseUrl,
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
      vaultBalance,
      vault,
      refreshVault,
      isDemoMode,
      apiBaseUrl,
      publicApiBaseUrl,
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
