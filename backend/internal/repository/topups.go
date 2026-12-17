package repository

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Topups owns every read and write on the top-up invoice table.
type Topups struct{ db *gorm.DB }

// NewTopups returns a top-up store over the given connection.
func NewTopups(db *gorm.DB) *Topups { return &Topups{db: db} }

// CreateTopupParams is what the API accepts when minting a top-up invoice.
type CreateTopupParams struct {
	CKBAddress    string
	Amount        float64
	Currency      string
	Source        string
	InvoiceString string
	PaymentHash   string
}

// CreateTopup finds or creates the vault owner, then records the invoice as OPEN.
// The row is written before the user pays so the poller has something to credit.
func (r *Topups) CreateTopup(ctx context.Context, p CreateTopupParams) (*Topup, error) {
	if micros(p.Amount) <= 0 {
		return nil, ErrInvalidAmount
	}

	var topup Topup
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		user, err := findOrCreateUser(tx, p.CKBAddress)
		if err != nil {
			return err
		}
		topup = Topup{
			UserID:        user.ID,
			Amount:        p.Amount,
			Asset:         AssetRUSD,
			Currency:      p.Currency,
			Source:        p.Source,
			InvoiceString: p.InvoiceString,
			PaymentHash:   p.PaymentHash,
			Status:        TopupStatusOpen,
		}
		if err := tx.Create(&topup).Error; err != nil {
			return fmt.Errorf("create topup: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &topup, nil
}

// OpenTopups returns the invoices still waiting for payment, oldest first, so the
// poller works through them in the order they were minted.
func (r *Topups) OpenTopups(ctx context.Context, limit int) ([]Topup, error) {
	var topups []Topup
	err := r.db.WithContext(ctx).
		Where("status = ?", TopupStatusOpen).
		Order("created_at ASC").
		Limit(limit).
		Find(&topups).Error
	if err != nil {
		return nil, fmt.Errorf("list open topups: %w", err)
	}
	return topups, nil
}

// OpenTopupsByCKBAddress returns only the open invoices of one wallet, so a
// dashboard read can settle its own invoice without sweeping every wallet.
func (r *Topups) OpenTopupsByCKBAddress(ctx context.Context, ckbAddress string, limit int) ([]Topup, error) {
	var topups []Topup
	err := r.db.WithContext(ctx).
		Joins("JOIN users ON users.id = topups.user_id").
		Where("users.ckb_address = ? AND topups.status = ?", ckbAddress, TopupStatusOpen).
		Order("topups.created_at ASC").
		Limit(limit).
		Find(&topups).Error
	if err != nil {
		return nil, fmt.Errorf("list open topups for wallet: %w", err)
	}
	return topups, nil
}

// SettledTopupsByCKBAddress returns the PAID invoices for one wallet, newest
// first, so the vault ledger can show money coming in next to money going out.
func (r *Topups) SettledTopupsByCKBAddress(ctx context.Context, ckbAddress string, limit int) ([]Topup, error) {
	var topups []Topup
	err := r.db.WithContext(ctx).
		Joins("JOIN users ON users.id = topups.user_id").
		Where("users.ckb_address = ? AND topups.status = ?", ckbAddress, TopupStatusPaid).
		Order("topups.created_at DESC").
		Limit(limit).
		Find(&topups).Error
	if err != nil {
		return nil, fmt.Errorf("list settled topups: %w", err)
	}
	return topups, nil
}

// Settle credits the vault and marks the invoice PAID in one transaction. The
// OPEN check happens under a row lock, so two pollers that see the same Paid
// invoice cannot both credit it.
func (r *Topups) Settle(ctx context.Context, topupID uuid.UUID) (bool, error) {
	credited := false

	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var topup Topup
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&topup, "id = ?", topupID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return nil
			}
			return fmt.Errorf("lock topup: %w", err)
		}
		if topup.Status != TopupStatusOpen {
			return nil
		}

		var user User
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&user, "id = ?", topup.UserID).Error; err != nil {
			return fmt.Errorf("lock vault owner: %w", err)
		}

		balance := addAmount(user.VaultRUSDBalance, topup.Amount)
		if err := tx.Model(&User{}).Where("id = ?", user.ID).
			Update("vault_rusd_balance", balance).Error; err != nil {
			return fmt.Errorf("credit vault: %w", err)
		}

		paidAt := time.Now().UTC()
		if err := tx.Model(&Topup{}).Where("id = ?", topup.ID).Updates(map[string]any{
			"status":  TopupStatusPaid,
			"paid_at": &paidAt,
		}).Error; err != nil {
			return fmt.Errorf("mark topup paid: %w", err)
		}

		credited = true
		return nil
	})
	if err != nil {
		return false, err
	}
	return credited, nil
}

// MarkTopupStatus records a terminal state that is not a payment, e.g. Expired.
func (r *Topups) MarkTopupStatus(ctx context.Context, topupID uuid.UUID, status TopupStatus) error {
	return r.db.WithContext(ctx).Model(&Topup{}).
		Where("id = ? AND status = ?", topupID, TopupStatusOpen).
		Update("status", status).Error
}

// TopupsByCKBAddress returns the newest top-up invoices for one wallet.
func (r *Topups) TopupsByCKBAddress(ctx context.Context, ckbAddress string, limit int) ([]Topup, error) {
	var topups []Topup
	err := r.db.WithContext(ctx).
		Joins("JOIN users ON users.id = topups.user_id").
		Where("users.ckb_address = ?", ckbAddress).
		Order("topups.created_at DESC").
		Limit(limit).
		Find(&topups).Error
	if err != nil {
		return nil, fmt.Errorf("list topups: %w", err)
	}
	return topups, nil
}

// ByPaymentHash finds one invoice by the hash the node reports.
func (r *Topups) ByPaymentHash(ctx context.Context, paymentHash string) (*Topup, error) {
	var topup Topup
	err := r.db.WithContext(ctx).Where("payment_hash = ?", paymentHash).First(&topup).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, fmt.Errorf("lookup topup: %w", err)
	}
	return &topup, nil
}
