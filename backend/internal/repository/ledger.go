package repository

import (
	"context"
	"errors"
	"fmt"

	"gorm.io/gorm"
)

// Vault is the owner row without any card detail.
type Vault struct {
	CKBAddress       string
	VaultRUSDBalance float64
}

// VaultByCKBAddress returns the owner row for an address. A wallet that has
// never minted a card has no row yet, which is not an error: it simply holds a
// zero balance, so the caller gets an empty vault instead of a 404.
func (r *Cards) VaultByCKBAddress(ctx context.Context, ckbAddress string) (*Vault, error) {
	var user User
	err := r.db.WithContext(ctx).Where("ckb_address = ?", ckbAddress).First(&user).Error
	switch {
	case err == nil:
		return &Vault{CKBAddress: user.CKBAddress, VaultRUSDBalance: user.VaultRUSDBalance}, nil
	case errors.Is(err, gorm.ErrRecordNotFound):
		return &Vault{CKBAddress: ckbAddress}, nil
	default:
		return nil, fmt.Errorf("lookup vault: %w", err)
	}
}

// LedgerEntry is one immutable transaction row with its card label, so the
// dashboard can render a feed without a second round trip per row.
type LedgerEntry struct {
	ID          string
	CardID      string
	CardLabel   string
	Direction   TxDirection
	Amount      float64
	Asset       string
	Status      TxStatus
	BlockReason *string
	PaymentHash *string
	LatencyMs   *int
	CreatedAt   string
}

// LedgerByCKBAddress returns the newest ledger rows for every card owned by an
// address. limit is clamped by the caller.
func (r *Cards) LedgerByCKBAddress(ctx context.Context, ckbAddress string, limit int) ([]LedgerEntry, error) {
	type row struct {
		ID          string
		CardID      string
		CardLabel   string
		Direction   TxDirection
		Amount      float64
		Asset       string
		Status      TxStatus
		BlockReason *string
		PaymentHash *string
		LatencyMs   *int
		CreatedAt   string
	}

	rows := []row{}
	err := r.db.WithContext(ctx).
		Table("transactions").
		Select(`transactions.id::text AS id,
			transactions.card_id::text AS card_id,
			flick_cards.label AS card_label,
			transactions.direction,
			transactions.amount,
			transactions.asset,
			transactions.status,
			transactions.block_reason,
			transactions.payment_hash,
			transactions.latency_ms,
			to_char(transactions.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at`).
		Joins("JOIN flick_cards ON flick_cards.id = transactions.card_id").
		Joins("JOIN users ON users.id = flick_cards.user_id").
		Where("users.ckb_address = ?", ckbAddress).
		Order("transactions.created_at DESC").
		Limit(limit).
		Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("list ledger: %w", err)
	}

	entries := make([]LedgerEntry, 0, len(rows))
	for _, r := range rows {
		entries = append(entries, LedgerEntry{
			ID:          r.ID,
			CardID:      r.CardID,
			CardLabel:   r.CardLabel,
			Direction:   r.Direction,
			Amount:      r.Amount,
			Asset:       r.Asset,
			Status:      r.Status,
			BlockReason: r.BlockReason,
			PaymentHash: r.PaymentHash,
			LatencyMs:   r.LatencyMs,
			CreatedAt:   r.CreatedAt,
		})
	}
	return entries, nil
}
