package service

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/med4ka/flickpay/backend/internal/repository"
)

// ledgerLimit caps how many ledger rows one request returns. The dashboard feed
// only shows the newest handful, so a larger window is wasted work.
const ledgerLimit = 50

// VaultView is the dashboard summary for one CKB address: the owner balance
// plus the aggregate of every card they own and the newest ledger rows.
type VaultView struct {
	CKBAddress       string      `json:"ckb_address"`
	VaultRUSDBalance float64     `json:"vault_rusd_balance"`
	ActiveCards      int         `json:"active_cards"`
	TotalCards       int         `json:"total_cards"`
	TotalSpendCap    float64     `json:"total_spend_cap"`
	TotalSpent       float64     `json:"total_spent"`
	TotalReserved    float64     `json:"total_reserved"`
	TotalRemaining   float64     `json:"total_remaining"`
	Ledger           []LedgerRow `json:"ledger"`
}

// LedgerRow is one transaction in the dashboard feed.
type LedgerRow struct {
	ID          string  `json:"id"`
	CardID      string  `json:"card_id"`
	CardLabel   string  `json:"card_label"`
	Direction   string  `json:"direction"`
	Amount      float64 `json:"amount"`
	Asset       string  `json:"asset"`
	Status      string  `json:"status"`
	BlockReason *string `json:"block_reason"`
	PaymentHash *string `json:"payment_hash"`
	LatencyMs   *int    `json:"latency_ms"`
	CreatedAt   string  `json:"created_at"`
}

// VaultService reads the vault summary for the dashboard.
type VaultService struct {
	cards *repository.Cards
}

// NewVaultService returns a vault service over the card store.
func NewVaultService(cards *repository.Cards) *VaultService {
	return &VaultService{cards: cards}
}

// VaultSummary aggregates the vault balance, every card total, and the newest
// ledger rows for one CKB address.
func (s *VaultService) VaultSummary(ctx context.Context, ckbAddress string) (*VaultView, *APIError) {
	ckbAddress = strings.TrimSpace(ckbAddress)
	if ckbAddress == "" {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "ckb_address query param is required")
	}

	vault, err := s.cards.VaultByCKBAddress(ctx, ckbAddress)
	if err != nil {
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not read vault")
	}

	cards, err := s.cards.ListByCKBAddress(ctx, ckbAddress)
	if err != nil {
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not list cards")
	}

	view := &VaultView{
		CKBAddress:       vault.CKBAddress,
		VaultRUSDBalance: vault.VaultRUSDBalance,
		TotalCards:       len(cards),
		Ledger:           []LedgerRow{},
	}

	for _, card := range cards {
		if card.Status != repository.CardStatusActive || time.Now().After(card.ExpiresAt) {
			continue
		}
		view.ActiveCards++
		view.TotalSpendCap += card.SpendCap
		view.TotalSpent += card.SpentAmount
		view.TotalReserved += card.ReservedAmount
		view.TotalRemaining += card.Remaining()
	}

	entries, err := s.cards.LedgerByCKBAddress(ctx, ckbAddress, ledgerLimit)
	if err != nil {
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not read ledger")
	}
	for _, e := range entries {
		view.Ledger = append(view.Ledger, LedgerRow{
			ID:          e.ID,
			CardID:      e.CardID,
			CardLabel:   e.CardLabel,
			Direction:   string(e.Direction),
			Amount:      e.Amount,
			Asset:       e.Asset,
			Status:      string(e.Status),
			BlockReason: e.BlockReason,
			PaymentHash: e.PaymentHash,
			LatencyMs:   e.LatencyMs,
			CreatedAt:   e.CreatedAt,
		})
	}

	return view, nil
}
