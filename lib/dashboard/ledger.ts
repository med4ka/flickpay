import type { LedgerRow, SettlementLogEntry } from "@/lib/dashboard/types";

function shortHash(hash: string | null): string | undefined {
  if (!hash) return undefined;
  return `${hash.slice(0, 8)}...${hash.slice(-4)}`;
}

/**
 * Maps one ledger row from GET /api/vault onto a feed entry. Rows that are not
 * part of the spend feed (top-up credits) return null and are dropped.
 */
export function ledgerToEntry(row: LedgerRow): SettlementLogEntry | null {
  if (row.direction === "BURN_RECLAIM") {
    return {
      id: row.id,
      type: "BURNED",
      amount_rusd: row.amount,
      note: `Card Burned · ${row.amount.toFixed(2)} ${row.asset} Returned`,
      created_at: row.created_at,
      is_demo: false,
    };
  }

  if (row.direction !== "CHARGE") return null;

  const base = {
    id: row.id,
    amount_rusd: row.amount,
    tx_hash: shortHash(row.payment_hash),
    latency_ms: row.latency_ms ?? undefined,
    note: row.card_label,
    created_at: row.created_at,
    is_demo: false,
  };

  switch (row.status) {
    case "SETTLED":
      return { ...base, type: "SETTLED" };
    case "BLOCKED":
      return { ...base, type: "BLOCKED", reason: row.block_reason ?? undefined };
    case "FAILED":
      return { ...base, type: "FAILED", reason: row.block_reason ?? undefined };
    default:
      return null;
  }
}
