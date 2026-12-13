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

// CreateCardParams is what the API accepts to mint a card (PRD 6.2 POST /api/cards).
type CreateCardParams struct {
	CKBAddress string
	Label      string
	SpendCap   float64
	ExpiresAt  time.Time
	APIKeyHash string
}

// BurnResult is what a burn reclaims from the card's unused limit.
type BurnResult struct {
	Card      FlickCard
	Reclaimed float64
}

// CreateCard finds or creates the owner by CKB address, then inserts an ACTIVE card.
// The caller only ever passes a hash, so the plaintext token never reaches the DB.
func (r *Cards) CreateCard(ctx context.Context, p CreateCardParams) (*FlickCard, error) {
	if micros(p.SpendCap) <= 0 {
		return nil, ErrInvalidAmount
	}

	var card FlickCard
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		user, err := findOrCreateUser(tx, p.CKBAddress)
		if err != nil {
			return err
		}

		hash := p.APIKeyHash
		card = FlickCard{
			UserID:     user.ID,
			Label:      p.Label,
			SpendCap:   p.SpendCap,
			Status:     CardStatusActive,
			APIKeyHash: &hash,
			ExpiresAt:  p.ExpiresAt,
		}
		if err := tx.Create(&card).Error; err != nil {
			return fmt.Errorf("create card: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &card, nil
}

// findOrCreateUser is race-safe: two concurrent card creations for the same
// address collide on the ckb_address unique index, and the loser re-reads.
func findOrCreateUser(tx *gorm.DB, ckbAddress string) (*User, error) {
	var user User
	err := tx.Where("ckb_address = ?", ckbAddress).First(&user).Error
	if err == nil {
		return &user, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, fmt.Errorf("lookup user: %w", err)
	}

	user = User{CKBAddress: ckbAddress}
	res := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&user)
	if res.Error != nil {
		return nil, fmt.Errorf("create user: %w", res.Error)
	}
	if res.RowsAffected == 0 {
		if err := tx.Where("ckb_address = ?", ckbAddress).First(&user).Error; err != nil {
			return nil, fmt.Errorf("reload user: %w", err)
		}
	}
	return &user, nil
}

// ByID loads one card without its owner.
func (r *Cards) ByID(ctx context.Context, cardID uuid.UUID) (*FlickCard, error) {
	var card FlickCard
	if err := r.db.WithContext(ctx).First(&card, "id = ?", cardID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrCardNotFound
		}
		return nil, fmt.Errorf("lookup card: %w", err)
	}
	return &card, nil
}

// BurnCard revokes the card, drops its API key hash and records the reclaimed
// limit. Everything happens under one row lock, so a burn cannot interleave
// with an in-flight Reserve and report a limit that was already spent.
//
// Reclaimed is spend_cap - spent - reserved: a charge that is still inflight
// (reserved) may settle after the burn, so counting it as reclaimed would
// over-report the freed limit.
func (r *Cards) BurnCard(ctx context.Context, cardID uuid.UUID) (*BurnResult, error) {
	var result BurnResult

	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		card, err := lockCard(tx, cardID)
		if err != nil {
			return err
		}
		if card.Status == CardStatusBurned {
			return ErrCardAlreadyBurned
		}

		remaining := micros(card.SpendCap) - micros(card.SpentAmount) - micros(card.ReservedAmount)
		if remaining < 0 {
			remaining = 0
		}
		result.Reclaimed = units(remaining)

		if err := tx.Model(&FlickCard{}).Where("id = ?", card.ID).Updates(map[string]any{
			"status":       CardStatusBurned,
			"api_key_hash": nil,
		}).Error; err != nil {
			return fmt.Errorf("burn card: %w", err)
		}

		if err := tx.Create(&Transaction{
			CardID:    card.ID,
			Direction: DirectionBurnReclaim,
			Amount:    result.Reclaimed,
			Asset:     card.Asset,
			Status:    TxStatusSettled,
		}).Error; err != nil {
			return fmt.Errorf("record reclaim: %w", err)
		}

		card.Status = CardStatusBurned
		card.APIKeyHash = nil
		result.Card = *card
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &result, nil
}

// ListByCKBAddress returns every card owned by that CKB address.
func (r *Cards) ListByCKBAddress(ctx context.Context, ckbAddress string) ([]FlickCard, error) {
	var cards []FlickCard
	err := r.db.WithContext(ctx).
		Joins("JOIN users ON users.id = flick_cards.user_id").
		Where("users.ckb_address = ?", ckbAddress).
		Order("flick_cards.created_at DESC").
		Find(&cards).Error
	if err != nil {
		return nil, fmt.Errorf("list cards: %w", err)
	}
	return cards, nil
}

// Remaining is the spendable headroom left on a card.
func (c *FlickCard) Remaining() float64 {
	left := micros(c.SpendCap) - micros(c.SpentAmount) - micros(c.ReservedAmount)
	if left < 0 {
		return 0
	}
	return units(left)
}
