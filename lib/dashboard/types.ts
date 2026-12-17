export type CardStatus = "ACTIVE" | "BURNED" | "EXPIRED";

export type CardThemeVariant = "blue" | "copper" | "silver";

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
  };
}

/** Matches GET /api/cards?ckb_address=... response item in docs/api-spec.md */
export interface BackendCard {
  card_id: string;
  label: string;
  asset: string;
  status: CardStatus;
  spend_cap: number;
  spent_amount: number;
  reserved_amount: number;
  remaining: number;
  expires_at: string;
  created_at: string;
}

/** UI-enriched card model: the API row plus what the card art needs. */
export interface DashboardCard extends BackendCard {
  last_four: string;
  variant: CardThemeVariant;
  connection_label: string;
}

export interface CreateCardRequest {
  ckb_address: string;
  label?: string;
  spend_cap: number;
  expires_in_hours: number;
}

export interface CreateCardResponse {
  card_id: string;
  api_key: string;
}

export interface BurnCardResponse {
  status: "BURNED";
  reclaimed_amount: number;
}

export interface NodeChannel {
  channel_id: string;
  peer_pubkey: string;
  state: string;
  enabled: boolean;
  is_acceptor: boolean;
  local_balance: number;
  remote_balance: number;
  capacity: number;
}

export interface NodePeer {
  pubkey: string;
  address: string;
}

export interface NodeHealthResponse {
  status: string;
  version: string;
  pubkey: string;
  chain_hash: string;
  addresses: string[];
  peers_count: number;
  channel_count: number;
  total_local_balance: number;
  total_remote_balance: number;
  channels: NodeChannel[];
  pending_channels: NodeChannel[];
  peers: NodePeer[];
  latency_ms: number;
}

export interface TopUpRusdResponse {
  topup_id: string;
  invoice_string: string;
  payment_hash: string;
  amount: number;
  asset: string;
  currency: string;
  source: string;
  status: string;
  created_at: string;
}

export type TopupStatus = "OPEN" | "PAID" | "EXPIRED" | "CANCELLED";

/** Matches GET /api/topups?ckb_address=... response item. */
export interface TopupView {
  topup_id: string;
  amount: number;
  asset: string;
  currency: string;
  source: string;
  invoice_string: string;
  payment_hash: string;
  status: TopupStatus;
  paid_at: string | null;
  created_at: string;
}

export interface PairView {
  pairing_id: string;
  card_id: string;
  card_label: string;
  domain: string;
  remaining_rusd: number;
  status: "CONNECTED" | "REVOKED";
  created_at: string;
}

export interface ChargeResponse {
  status: "SETTLED" | "PENDING";
  payment_hash: string;
  latency_ms: number;
}

export type SettlementEventType =
  | "SETTLED"
  | "BLOCKED"
  | "FAILED"
  | "BURNED"
  | "PENDING"
  | "TOPUP";

export interface SettlementLogEntry {
  id: string;
  type: SettlementEventType;
  amount_rusd: number;
  latency_ms?: number;
  tx_hash?: string;
  reason?: string;
  note?: string;
  http_status?: number;
  created_at: string;
}

/** One row of the ledger as GET /api/vault returns it. */
export interface LedgerRow {
  id: string;
  card_id: string;
  card_label: string;
  direction: string;
  amount: number;
  asset: string;
  status: string;
  block_reason: string | null;
  payment_hash: string | null;
  latency_ms: number | null;
  created_at: string;
}

/** Matches GET /api/vault?ckb_address=... in docs/api-spec.md */
export interface VaultResponse {
  ckb_address: string;
  vault_rusd_balance: number;
  active_cards: number;
  total_cards: number;
  total_spend_cap: number;
  total_spent: number;
  total_reserved: number;
  total_remaining: number;
  ledger: LedgerRow[];
}
