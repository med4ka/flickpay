import type { LedgerRow, SettlementLogEntry } from "@/lib/dashboard/types";

function shortHash(hash: string | null): string | undefined {
  if (!hash) return undefined;
  return `${hash.slice(0, 8)}...${hash.slice(-4)}`;
}

/**
 * Maps one row from GET /api/vault onto a feed entry. Card rows carry charges and
 * burns; a settled top-up arrives as TOPUP_RUSD and reads as money coming in.
 */
export function ledgerToEntry(row: LedgerRow): SettlementLogEntry | null {
  switch (row.direction) {
    case "BURN_RECLAIM":
      return {
        id: row.id,
        type: "BURNED",
        amount_rusd: row.amount,
        note: `Card Burned · ${row.amount.toFixed(2)} ${row.asset} Returned`,
        created_at: row.created_at,
      };

    case "TOPUP_RUSD":
    case "TOPUP_LN":
    case "TOPUP_CKB":
      return {
        id: row.id,
        type: "TOPUP",
        amount_rusd: row.amount,
        tx_hash: shortHash(row.payment_hash),
        note: row.card_label,
        created_at: row.created_at,
      };

    case "CHARGE": {
      const base = {
        id: row.id,
        amount_rusd: row.amount,
        tx_hash: shortHash(row.payment_hash),
        latency_ms: row.latency_ms ?? undefined,
        note: row.card_label,
        created_at: row.created_at,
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

    default:
      return null;
  }
}
