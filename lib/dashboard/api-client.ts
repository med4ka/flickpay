import type {
  ApiErrorEnvelope,
  BackendCard,
  BurnCardResponse,
  ChargeResponse,
  CreateCardRequest,
  CreateCardResponse,
  NodeHealthResponse,
  PairView,
  TopUpRusdResponse,
  TopupView,
  VaultResponse,
} from "@/lib/dashboard/types";

export class FlickPayApiError extends Error {
  status: number;
  code: string;
  isNetworkError: boolean;

  constructor(
    message: string,
    options: { status?: number; code?: string; isNetworkError?: boolean } = {}
  ) {
    super(message);
    this.name = "FlickPayApiError";
    this.status = options.status ?? 0;
    this.code = options.code ?? "UNKNOWN_ERROR";
    this.isNetworkError = options.isNetworkError ?? false;
  }
}

async function requestJson<T>(
  baseUrl: string,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const url = `${baseUrl.replace(/\/+$/, "")}${path}`;
  const headers = new Headers(init.headers);

  // Fiber rejects POST bodies without Content-Type: application/json
  if (init.method === "POST" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch {
    throw new FlickPayApiError(
      `Could not reach the backend at ${baseUrl || "/api"}. Is the Go server running?`,
      { status: 0, code: "NETWORK_UNREACHABLE", isNetworkError: true }
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");

  // A deployment without the Go API answers 404 with an HTML page for /api/*.
  // Treating that as "reachable but broken" made the header claim the API was
  // online while nothing worked, so a non-JSON 404 counts as unreachable.
  if (response.status === 404 && !isJson) {
    throw new FlickPayApiError(
      `No API behind ${baseUrl || "/api"} (404). The dashboard needs API_URL pointing at the Go server.`,
      { status: 404, code: "NETWORK_UNREACHABLE", isNetworkError: true }
    );
  }

  if (!response.ok) {
    if (isJson) {
      const errBody = (await response.json()) as Partial<ApiErrorEnvelope>;
      if (errBody?.error) {
        throw new FlickPayApiError(errBody.error.message, {
          status: response.status,
          code: errBody.error.code,
        });
      }
    }
    const text = await response.text().catch(() => "");
    throw new FlickPayApiError(
      text || `HTTP ${response.status} from ${path}`,
      { status: response.status, code: `HTTP_${response.status}` }
    );
  }

  return (await response.json()) as T;
}

export function fetchHealth(baseUrl: string): Promise<unknown> {
  return requestJson<unknown>(baseUrl, "/api/health");
}

export function fetchNodeHealth(baseUrl: string): Promise<NodeHealthResponse> {
  return requestJson<NodeHealthResponse>(baseUrl, "/api/health/node");
}

export function fetchVault(
  baseUrl: string,
  ckbAddress: string
): Promise<VaultResponse> {
  const query = encodeURIComponent(ckbAddress);
  return requestJson<VaultResponse>(baseUrl, `/api/vault?ckb_address=${query}`);
}

export async function fetchCards(
  baseUrl: string,
  ckbAddress: string
): Promise<BackendCard[]> {
  const query = encodeURIComponent(ckbAddress);
  const res = await requestJson<{ cards: BackendCard[] }>(
    baseUrl,
    `/api/cards?ckb_address=${query}`
  );
  return Array.isArray(res.cards) ? res.cards : [];
}

export function createCardApi(
  baseUrl: string,
  payload: CreateCardRequest
): Promise<CreateCardResponse> {
  return requestJson<CreateCardResponse>(baseUrl, "/api/cards", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function burnCardApi(
  baseUrl: string,
  cardId: string
): Promise<BurnCardResponse> {
  return requestJson<BurnCardResponse>(
    baseUrl,
    `/api/cards/${encodeURIComponent(cardId)}/burn`,
    {
      method: "POST",
      body: "{}",
    }
  );
}

export async function fetchTopups(
  baseUrl: string,
  ckbAddress: string
): Promise<TopupView[]> {
  const query = encodeURIComponent(ckbAddress);
  const res = await requestJson<{ topups: TopupView[] }>(
    baseUrl,
    `/api/topups?ckb_address=${query}`
  );
  return Array.isArray(res.topups) ? res.topups : [];
}

export function createRusdTopupApi(
  baseUrl: string,
  ckbAddress: string,
  amount: number
): Promise<TopUpRusdResponse> {
  return requestJson<TopUpRusdResponse>(baseUrl, "/api/topup/rusd", {
    method: "POST",
    body: JSON.stringify({ ckb_address: ckbAddress, amount }),
  });
}

export function createLightningTopupApi(
  baseUrl: string,
  ckbAddress: string,
  amount: number
): Promise<TopUpRusdResponse> {
  return requestJson<TopUpRusdResponse>(baseUrl, "/api/topup/lightning", {
    method: "POST",
    body: JSON.stringify({ ckb_address: ckbAddress, amount }),
  });
}

export async function fetchPairs(
  baseUrl: string,
  ckbAddress: string
): Promise<PairView[]> {
  const query = encodeURIComponent(ckbAddress);
  const res = await requestJson<{ pairs: PairView[] }>(
    baseUrl,
    `/api/connect?ckb_address=${query}`
  );
  return Array.isArray(res.pairs) ? res.pairs : [];
}

export function pairAppApi(
  baseUrl: string,
  cardId: string,
  pairingUri: string
): Promise<PairView> {
  return requestJson<PairView>(baseUrl, "/api/connect/pair", {
    method: "POST",
    body: JSON.stringify({ card_id: cardId, pairing_uri: pairingUri }),
  });
}

export function revokePairApi(
  baseUrl: string,
  pairingId: string
): Promise<PairView> {
  return requestJson<PairView>(
    baseUrl,
    `/api/connect/${encodeURIComponent(pairingId)}/revoke`,
    { method: "POST", body: "{}" }
  );
}

export function chargeInvoiceApi(
  baseUrl: string,
  apiKey: string,
  invoice: string
): Promise<ChargeResponse> {
  return requestJson<ChargeResponse>(baseUrl, "/api/v1/charge", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify({ invoice: invoice.trim() }),
  });
}

export interface AbandonChannelResponse {
  channel_id: string;
  status: string;
}

/** Drops a channel that never reached ChannelReady. */
export function abandonChannelApi(
  baseUrl: string,
  channelId: string
): Promise<AbandonChannelResponse> {
  return requestJson<AbandonChannelResponse>(
    baseUrl,
    `/api/channels/${encodeURIComponent(channelId)}/abandon`,
    { method: "POST", body: "{}" }
  );
}
