package repository

import (
	"context"
	"errors"
	"fmt"
	"math"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	ErrCardNotFound      = errors.New("card not found")
	ErrCardBlocked       = errors.New("card is not active")
	ErrCapExceeded       = errors.New("spend cap exceeded")
	ErrInvalidAmount     = errors.New("amount must be positive")
	ErrNoReservation     = errors.New("reservation does not cover amount")
	ErrCardAlreadyBurned = errors.New("card already burned")
)

// amountScale matches the numeric(20,6) columns; cap math runs on integer
// millionths so float64 rounding can never let a charge slip past the cap.
const amountScale = 1e6

func micros(v float64) int64         { return int64(math.Round(v * amountScale)) }
func units(m int64) float64          { return float64(m) / amountScale }
func addAmount(a, b float64) float64 { return units(micros(a) + micros(b)) }
func subAmount(a, b float64) float64 { return units(micros(a) - micros(b)) }

// Cards owns every read and write on flick_cards + its charge ledger rows.
type Cards struct{ db *gorm.DB }

func NewCards(db *gorm.DB) *Cards { return &Cards{db: db} }

// ByAPIKeyHash resolves the bearer token owner. The hash is the only secret
// FlickPay stores, so a leaked DB row cannot be replayed as an API token.
func (r *Cards) ByAPIKeyHash(ctx context.Context, hash string) (*FlickCard, error) {
	var card FlickCard
	if err := r.db.WithContext(ctx).Where("api_key_hash = ?", hash).First(&card).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrCardNotFound
		}
		return nil, fmt.Errorf("lookup card: %w", err)
	}
	return &card, nil
}

// Reserve locks the card row, re-checks status and cap under that lock, then
// moves amount into reserved_amount. SELECT ... FOR UPDATE is the double-spend
// gate: concurrent charges serialise here, so spent+reserved can never exceed cap.
func (r *Cards) Reserve(ctx context.Context, cardID uuid.UUID, amount float64) (*FlickCard, error) {
	if micros(amount) <= 0 {
		return nil, ErrInvalidAmount
	}

	var card FlickCard
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&card, "id = ?", cardID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrCardNotFound
			}
			return fmt.Errorf("lock card: %w", err)
		}
		if card.Status != CardStatusActive {
			return ErrCardBlocked
		}
		if micros(card.SpentAmount)+micros(card.ReservedAmount)+micros(amount) > micros(card.SpendCap) {
			return ErrCapExceeded
		}

		card.ReservedAmount = addAmount(card.ReservedAmount, amount)
		if err := tx.Model(&FlickCard{}).Where("id = ?", card.ID).
			Update("reserved_amount", card.ReservedAmount).Error; err != nil {
			return fmt.Errorf("write reservation: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &card, nil
}

// Settle turns a reservation into a spend and records the SETTLED charge.
func (r *Cards) Settle(ctx context.Context, cardID uuid.UUID, amount float64, asset, paymentHash string, latencyMs int) error {
	paymentHashCopy, latencyCopy := paymentHash, latencyMs

	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		card, err := lockCard(tx, cardID)
		if err != nil {
			return err
		}
		if micros(card.ReservedAmount) < micros(amount) {
			return ErrNoReservation
		}

		card.ReservedAmount = subAmount(card.ReservedAmount, amount)
		card.SpentAmount = addAmount(card.SpentAmount, amount)
		if err := tx.Model(&FlickCard{}).Where("id = ?", card.ID).Updates(map[string]any{
			"reserved_amount": card.ReservedAmount,
			"spent_amount":    card.SpentAmount,
		}).Error; err != nil {
			return fmt.Errorf("settle card: %w", err)
		}

		return tx.Create(&Transaction{
			CardID:      card.ID,
			Direction:   DirectionCharge,
			Amount:      amount,
			Asset:       asset,
			Status:      TxStatusSettled,
			PaymentHash: &paymentHashCopy,
			LatencyMs:   &latencyCopy,
		}).Error
	})
}

// Release hands the reserved amount back after a failed payout and records the
// FAILED charge. reason keeps the node error next to the attempt.
func (r *Cards) Release(ctx context.Context, cardID uuid.UUID, amount float64, asset, reason string, paymentHash *string, latencyMs *int) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		card, err := lockCard(tx, cardID)
		if err != nil {
			return err
		}

		released := micros(card.ReservedAmount) - micros(amount)
		if released < 0 {
			released = 0
		}
		card.ReservedAmount = units(released)
		if err := tx.Model(&FlickCard{}).Where("id = ?", card.ID).
			Update("reserved_amount", card.ReservedAmount).Error; err != nil {
			return fmt.Errorf("release reservation: %w", err)
		}

		return tx.Create(&Transaction{
			CardID:      card.ID,
			Direction:   DirectionCharge,
			Amount:      amount,
			Asset:       asset,
			Status:      TxStatusFailed,
			BlockReason: &reason,
			PaymentHash: paymentHash,
			LatencyMs:   latencyMs,
		}).Error
	})
}

// RecordBlocked stores a policy rejection so the dashboard can show attacks.
func (r *Cards) RecordBlocked(ctx context.Context, cardID uuid.UUID, amount float64, asset, reason string) error {
	return r.db.WithContext(ctx).Create(&Transaction{
		CardID:      cardID,
		Direction:   DirectionCharge,
		Amount:      amount,
		Asset:       asset,
		Status:      TxStatusBlocked,
		BlockReason: &reason,
	}).Error
}

// SettledCharge returns the SETTLED charge for this card+payment_hash, if any.
// It makes /charge idempotent: a replayed invoice must not be paid twice.
func (r *Cards) SettledCharge(ctx context.Context, cardID uuid.UUID, paymentHash string) (*Transaction, error) {
	var tx Transaction
	err := r.db.WithContext(ctx).
		Where("card_id = ? AND payment_hash = ? AND status = ?", cardID, paymentHash, TxStatusSettled).
		Order("created_at DESC").
		First(&tx).Error
	switch {
	case err == nil:
		return &tx, nil
	case errors.Is(err, gorm.ErrRecordNotFound):
		return nil, nil
	default:
		return nil, fmt.Errorf("lookup settled charge: %w", err)
	}
}

func lockCard(tx *gorm.DB, cardID uuid.UUID) (*FlickCard, error) {
	var card FlickCard
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
		First(&card, "id = ?", cardID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrCardNotFound
		}
		return nil, fmt.Errorf("lock card: %w", err)
	}
	return &card, nil
}
