package repository

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// ErrPairNotFound is returned when a pairing id does not exist or was revoked.
var ErrPairNotFound = errors.New("pairing not found")

// Pairs owns the dApp/app pairing table.
type Pairs struct{ db *gorm.DB }

// NewPairs returns a pairing store over the given connection.
func NewPairs(db *gorm.DB) *Pairs { return &Pairs{db: db} }

// PairRow is one pairing plus the card data the dashboard shows next to it.
type PairRow struct {
	ID         uuid.UUID
	CardID     uuid.UUID
	CardLabel  string
	Domain     string
	PairingURI string
	Status     PairingStatus
	SpendCap   float64
	Spent      float64
	Reserved   float64
	CreatedAt  time.Time
}

// Remaining is the spendable headroom left on the card behind the pairing.
func (p PairRow) Remaining() float64 {
	left := micros(p.SpendCap) - micros(p.Spent) - micros(p.Reserved)
	if left < 0 {
		return 0
	}
	return units(left)
}

// CreatePair records a pairing. An existing CONNECTED row for the same card and
// domain is returned as-is, so re-pasting the same URI is idempotent.
func (r *Pairs) CreatePair(ctx context.Context, cardID uuid.UUID, domain, pairingURI string) (*PairedApp, error) {
	var existing PairedApp
	err := r.db.WithContext(ctx).
		Where("card_id = ? AND domain = ? AND status = ?", cardID, domain, PairingConnected).
		First(&existing).Error
	if err == nil {
		return &existing, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, fmt.Errorf("lookup pairing: %w", err)
	}

	pair := PairedApp{
		CardID:     cardID,
		Domain:     domain,
		PairingURI: pairingURI,
		Status:     PairingConnected,
	}
	if err := r.db.WithContext(ctx).Create(&pair).Error; err != nil {
		return nil, fmt.Errorf("create pairing: %w", err)
	}
	return &pair, nil
}

// PairsByCKBAddress lists every pairing owned by one wallet, newest first.
func (r *Pairs) PairsByCKBAddress(ctx context.Context, ckbAddress string, limit int) ([]PairRow, error) {
	rows := []PairRow{}
	err := r.db.WithContext(ctx).
		Table("paired_apps").
		Select(`paired_apps.id,
			paired_apps.card_id,
			flick_cards.label AS card_label,
			paired_apps.domain,
			paired_apps.pairing_uri,
			paired_apps.status,
			flick_cards.spend_cap,
			flick_cards.spent_amount AS spent,
			flick_cards.reserved_amount AS reserved,
			paired_apps.created_at`).
		Joins("JOIN flick_cards ON flick_cards.id = paired_apps.card_id").
		Joins("JOIN users ON users.id = flick_cards.user_id").
		Where("users.ckb_address = ?", ckbAddress).
		Order("paired_apps.created_at DESC").
		Limit(limit).
		Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("list pairings: %w", err)
	}
	return rows, nil
}

// RevokePair marks one pairing REVOKED. It is idempotent: revoking twice leaves
// the original revoked_at in place.
func (r *Pairs) RevokePair(ctx context.Context, id uuid.UUID) (*PairedApp, error) {
	var pair PairedApp
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.First(&pair, "id = ?", id).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrPairNotFound
			}
			return fmt.Errorf("lookup pairing: %w", err)
		}
		if pair.Status == PairingRevoked {
			return nil
		}
		revokedAt := time.Now().UTC()
		if err := tx.Model(&PairedApp{}).Where("id = ?", pair.ID).Updates(map[string]any{
			"status":     PairingRevoked,
			"revoked_at": &revokedAt,
		}).Error; err != nil {
			return fmt.Errorf("revoke pairing: %w", err)
		}
		pair.Status = PairingRevoked
		pair.RevokedAt = &revokedAt
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &pair, nil
}

// RevokePairsByCard revokes every live pairing on a card. It runs after a burn,
// because a revoked token must not leave a dApp session claiming to be connected.
func (r *Pairs) RevokePairsByCard(ctx context.Context, cardID uuid.UUID) error {
	revokedAt := time.Now().UTC()
	return r.db.WithContext(ctx).Model(&PairedApp{}).
		Where("card_id = ? AND status = ?", cardID, PairingConnected).
		Updates(map[string]any{
			"status":     PairingRevoked,
			"revoked_at": &revokedAt,
		}).Error
}
