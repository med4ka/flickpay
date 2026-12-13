package repository_test

import (
	"errors"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/med4ka/flickpay/backend/internal/config"
	"github.com/med4ka/flickpay/backend/internal/repository"
)

// TestSchemaRoundTrip runs only when TEST_DATABASE_URL is set and rolls back.
func TestSchemaRoundTrip(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set TEST_DATABASE_URL to run against a real Postgres")
	}

	db, err := config.ConnectDatabase(dsn)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	if err := repository.MigrateDB(db); err != nil {
		t.Fatalf("migrate: %v", err)
	}

	errRollback := errors.New("rollback")
	err = db.Transaction(func(tx *gorm.DB) error {
		user := repository.User{CKBAddress: "ckt1q" + uuid.NewString()}
		if err := tx.Create(&user).Error; err != nil {
			return err
		}
		hash := "hash-" + uuid.NewString()
		card := repository.FlickCard{
			UserID:     user.ID,
			Label:      "agent-a",
			SpendCap:   10,
			APIKeyHash: &hash,
			ExpiresAt:  time.Now().Add(time.Hour),
		}
		if err := tx.Create(&card).Error; err != nil {
			return err
		}
		if card.Asset != repository.AssetRUSD || card.Status != repository.CardStatusActive {
			t.Fatalf("card defaults = asset %q status %q, want RUSD/ACTIVE", card.Asset, card.Status)
		}

		charge := repository.Transaction{
			CardID:    card.ID,
			Direction: repository.DirectionCharge,
			Amount:    1.5,
			Status:    repository.TxStatusSettled,
		}
		if err := tx.Create(&charge).Error; err != nil {
			return err
		}

		bad := repository.Transaction{CardID: card.ID, Direction: "NOPE", Amount: 1, Status: repository.TxStatusSettled}
		if err := tx.Create(&bad).Error; err == nil {
			t.Fatal("expected check constraint to reject direction NOPE")
		}
		return errRollback
	})
	if !errors.Is(err, errRollback) {
		t.Fatalf("transaction err = %v, want rollback", err)
	}
}
