package service

import (
	"context"
	"net/http"
	"sort"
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

// LedgerRow is one movement in the dashboard feed. Charge and burn rows come from
// the card ledger; a settled top-up is rendered as a `TOPUP_RUSD` row so money
// coming in sits next to money going out.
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
	cards  *repository.Cards
	topups *repository.Topups
	sync   *TopupSync
}

// NewVaultService returns a vault service. topups and sync may be nil in tests
// that only exercise the card totals.
func NewVaultService(cards *repository.Cards, topups *repository.Topups, sync *TopupSync) *VaultService {
	return &VaultService{cards: cards, topups: topups, sync: sync}
}

// VaultSummary aggregates the vault balance, every card total, and the newest
// ledger rows for one CKB address.
func (s *VaultService) VaultSummary(ctx context.Context, ckbAddress string) (*VaultView, *APIError) {
	ckbAddress = strings.TrimSpace(ckbAddress)
	if ckbAddress == "" {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "ckb_address query param is required")
	}

	// Settle this wallet's open invoices first: a payment made a moment ago then
	// shows up in the same response instead of waiting for the background tick.
	if s.sync != nil {
		if _, err := s.sync.SyncAddress(ctx, ckbAddress); err != nil {
			// A node hiccup must not turn a balance read into an error.
			_ = err
		}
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

	if s.topups != nil {
		settled, err := s.topups.SettledTopupsByCKBAddress(ctx, ckbAddress, ledgerLimit)
		if err != nil {
			return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not read top-up ledger")
		}
		for _, t := range settled {
			hash := t.PaymentHash
			view.Ledger = append(view.Ledger, LedgerRow{
				CardLabel:   "vault top-up",
				Direction:   string(repository.DirectionTopupRUSD),
				Amount:      t.Amount,
				Asset:       t.Asset,
				Status:      string(t.Status),
				PaymentHash: &hash,
				CreatedAt:   t.CreatedAt.UTC().Format(time.RFC3339),
				ID:          t.ID.String(),
			})
		}
	}

	// One feed, newest first, capped like the card ledger alone was.
	sort.SliceStable(view.Ledger, func(i, j int) bool {
		return view.Ledger[i].CreatedAt > view.Ledger[j].CreatedAt
	})
	if len(view.Ledger) > ledgerLimit {
		view.Ledger = view.Ledger[:ledgerLimit]
	}

	return view, nil
}
