package repository_test

import (
	"context"
	"errors"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/med4ka/flickpay/backend/internal/config"
	"github.com/med4ka/flickpay/backend/internal/repository"
)

// newCardStore runs only against a real PostgreSQL (TEST_DATABASE_URL); the
// atomic path cannot be proven against sqlite or a fake.
func newCardStore(t *testing.T) (*gorm.DB, *repository.Cards) {
	t.Helper()

	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set TEST_DATABASE_URL to run repository tests against real Postgres")
	}
	db, err := config.ConnectDatabase(dsn)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})
	if err := repository.MigrateDB(db); err != nil {
		t.Fatalf("migrate: %v", err)
	}
	return db, repository.NewCards(db)
}

func newCard(t *testing.T, db *gorm.DB, spendCap float64, status repository.CardStatus) *repository.FlickCard {
	t.Helper()

	user := repository.User{CKBAddress: "ckt1qtest" + uuid.NewString()}
	if err := db.Create(&user).Error; err != nil {
		t.Fatalf("create user: %v", err)
	}
	hash := "hash-" + uuid.NewString()
	card := repository.FlickCard{
		UserID:     user.ID,
		Label:      "agent-test",
		SpendCap:   spendCap,
		Status:     status,
		APIKeyHash: &hash,
		ExpiresAt:  time.Now().Add(time.Hour),
	}
	if err := db.Create(&card).Error; err != nil {
		t.Fatalf("create card: %v", err)
	}
	// Cleanup order: transactions -> card -> user (FK cascade would also work).
	t.Cleanup(func() {
		db.Where("card_id = ?", card.ID).Delete(&repository.Transaction{})
		db.Delete(&repository.FlickCard{}, "id = ?", card.ID)
		db.Delete(&repository.User{}, "id = ?", user.ID)
	})
	return &card
}

func reload(t *testing.T, db *gorm.DB, cardID uuid.UUID) repository.FlickCard {
	t.Helper()
	var card repository.FlickCard
	if err := db.First(&card, "id = ?", cardID).Error; err != nil {
		t.Fatalf("reload card: %v", err)
	}
	return card
}

// TestReserveSerialisesConcurrentCharges is the double-spend proof: 8 parallel
// 1.00 charges against a 2.00 cap, exactly 2 may win.
func TestReserveSerialisesConcurrentCharges(t *testing.T) {
	db, cards := newCardStore(t)
	card := newCard(t, db, 2, repository.CardStatusActive)

	const attempts = 8
	var (
		wg       sync.WaitGroup
		mu       sync.Mutex
		accepted int
		rejected int
	)
	for i := 0; i < attempts; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, err := cards.Reserve(context.Background(), card.ID, 1)
			mu.Lock()
			defer mu.Unlock()
			switch {
			case err == nil:
				accepted++
			case errors.Is(err, repository.ErrCapExceeded):
				rejected++
			default:
				t.Errorf("reserve: %v", err)
			}
		}()
	}
	wg.Wait()

	if accepted != 2 || rejected != attempts-2 {
		t.Fatalf("accepted = %d, rejected = %d; want 2 / %d", accepted, rejected, attempts-2)
	}
	if got := reload(t, db, card.ID).ReservedAmount; got != 2 {
		t.Fatalf("reserved = %v, want 2", got)
	}
}

func TestReserveRejectsChargeOverCap(t *testing.T) {
	db, cards := newCardStore(t)
	card := newCard(t, db, 5, repository.CardStatusActive)

	if _, err := cards.Reserve(context.Background(), card.ID, 3); err != nil {
		t.Fatalf("first reserve: %v", err)
	}
	if _, err := cards.Reserve(context.Background(), card.ID, 3); !errors.Is(err, repository.ErrCapExceeded) {
		t.Fatalf("second reserve err = %v, want ErrCapExceeded", err)
	}
	if got := reload(t, db, card.ID).ReservedAmount; got != 3 {
		t.Fatalf("reserved = %v, want 3 (rejected charge must not reserve)", got)
	}
}

func TestReserveRejectsInactiveCard(t *testing.T) {
	db, cards := newCardStore(t)
	card := newCard(t, db, 5, repository.CardStatusBurned)

	if _, err := cards.Reserve(context.Background(), card.ID, 1); !errors.Is(err, repository.ErrCardBlocked) {
		t.Fatalf("reserve err = %v, want ErrCardBlocked", err)
	}
}

func TestReserveRejectsZeroAmount(t *testing.T) {
	db, cards := newCardStore(t)
	card := newCard(t, db, 5, repository.CardStatusActive)

	if _, err := cards.Reserve(context.Background(), card.ID, 0); !errors.Is(err, repository.ErrInvalidAmount) {
		t.Fatalf("reserve err = %v, want ErrInvalidAmount", err)
	}
}

func TestSettleMovesReservedToSpent(t *testing.T) {
	db, cards := newCardStore(t)
	card := newCard(t, db, 5, repository.CardStatusActive)

	if _, err := cards.Reserve(context.Background(), card.ID, 1.25); err != nil {
		t.Fatalf("reserve: %v", err)
	}
	if err := cards.Settle(context.Background(), card.ID, 1.25, repository.AssetRUSD, "0xsettled", 42); err != nil {
		t.Fatalf("settle: %v", err)
	}

	got := reload(t, db, card.ID)
	if got.SpentAmount != 1.25 || got.ReservedAmount != 0 {
		t.Fatalf("card spent/reserved = %v/%v, want 1.25/0", got.SpentAmount, got.ReservedAmount)
	}

	var tx repository.Transaction
	if err := db.Where("card_id = ?", card.ID).First(&tx).Error; err != nil {
		t.Fatalf("ledger row: %v", err)
	}
	if tx.Status != repository.TxStatusSettled || tx.Direction != repository.DirectionCharge ||
		tx.Amount != 1.25 || tx.PaymentHash == nil || *tx.PaymentHash != "0xsettled" ||
		tx.LatencyMs == nil || *tx.LatencyMs != 42 {
		t.Fatalf("ledger row = %+v", tx)
	}
}

func TestSettleWithoutReservationIsRejected(t *testing.T) {
	db, cards := newCardStore(t)
	card := newCard(t, db, 5, repository.CardStatusActive)

	if err := cards.Settle(context.Background(), card.ID, 1, repository.AssetRUSD, "0xnone", 1); !errors.Is(err, repository.ErrNoReservation) {
		t.Fatalf("settle err = %v, want ErrNoReservation", err)
	}
}

func TestReleaseRestoresReservation(t *testing.T) {
	db, cards := newCardStore(t)
	card := newCard(t, db, 5, repository.CardStatusActive)

	if _, err := cards.Reserve(context.Background(), card.ID, 2); err != nil {
		t.Fatalf("reserve: %v", err)
	}
	reason := "send_payment rejected: route not found"
	if err := cards.Release(context.Background(), card.ID, 2, repository.AssetRUSD, reason, nil, nil); err != nil {
		t.Fatalf("release: %v", err)
	}

	got := reload(t, db, card.ID)
	if got.ReservedAmount != 0 || got.SpentAmount != 0 {
		t.Fatalf("card reserved/spent = %v/%v, want 0/0", got.ReservedAmount, got.SpentAmount)
	}

	var tx repository.Transaction
	if err := db.Where("card_id = ?", card.ID).First(&tx).Error; err != nil {
		t.Fatalf("ledger row: %v", err)
	}
	if tx.Status != repository.TxStatusFailed || tx.BlockReason == nil || *tx.BlockReason != reason {
		t.Fatalf("ledger row = %+v", tx)
	}
}
