package repository_test

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/med4ka/flickpay/backend/internal/repository"
)

func TestVaultByCKBAddressReturnsZeroForUnknownWallet(t *testing.T) {
	_, cards := newCardStore(t)

	vault, err := cards.VaultByCKBAddress(context.Background(), "ckt1qnowallet"+uuid.NewString())
	if err != nil {
		t.Fatalf("vault: %v", err)
	}
	if vault.VaultRUSDBalance != 0 {
		t.Fatalf("balance = %v, want 0 for a wallet with no row", vault.VaultRUSDBalance)
	}
}

func TestLedgerByCKBAddressReturnsNewestFirst(t *testing.T) {
	db, cards := newCardStore(t)
	address := "ckt1qledger" + uuid.NewString()
	card := newLifecycleCard(t, cards, address, 10)

	first := repository.Transaction{
		CardID:    card.ID,
		Direction: repository.DirectionCharge,
		Amount:    1,
		Asset:     "RUSD",
		Status:    repository.TxStatusSettled,
		CreatedAt: time.Now().Add(-2 * time.Minute),
	}
	second := repository.Transaction{
		CardID:      card.ID,
		Direction:   repository.DirectionCharge,
		Amount:      4,
		Asset:       "RUSD",
		Status:      repository.TxStatusBlocked,
		BlockReason: strPtr("spend_cap exceeded"),
	}
	if err := db.Create(&first).Error; err != nil {
		t.Fatalf("create first: %v", err)
	}
	if err := db.Create(&second).Error; err != nil {
		t.Fatalf("create second: %v", err)
	}

	t.Cleanup(func() {
		db.Where("card_id = ?", card.ID).Delete(&repository.Transaction{})
		db.Delete(&repository.FlickCard{}, "id = ?", card.ID)
		db.Delete(&repository.User{}, "id = ?", card.UserID)
	})

	entries, err := cards.LedgerByCKBAddress(context.Background(), address, 10)
	if err != nil {
		t.Fatalf("ledger: %v", err)
	}
	if len(entries) != 2 {
		t.Fatalf("entries = %d, want 2", len(entries))
	}
	if entries[0].Amount != 4 || entries[0].Status != repository.TxStatusBlocked {
		t.Fatalf("first entry = %+v, want the newest BLOCKED row", entries[0])
	}
	if entries[0].CardLabel != card.Label {
		t.Fatalf("card label = %q, want %q", entries[0].CardLabel, card.Label)
	}
	if entries[0].CreatedAt == "" {
		t.Fatal("created_at must be rendered for the feed")
	}
	if entries[1].Amount != 1 || entries[1].Status != repository.TxStatusSettled {
		t.Fatalf("second entry = %+v, want the older SETTLED row", entries[1])
	}
}

func TestLedgerByCKBAddressIsScopedToOneWallet(t *testing.T) {
	db, cards := newCardStore(t)
	mine := "ckt1qmine" + uuid.NewString()
	other := "ckt1qother" + uuid.NewString()

	card := newLifecycleCard(t, cards, mine, 10)
	foreign := newLifecycleCard(t, cards, other, 10)

	t.Cleanup(func() {
		ids := []uuid.UUID{card.ID, foreign.ID}
		db.Where("card_id IN ?", ids).Delete(&repository.Transaction{})
		db.Delete(&repository.FlickCard{}, "id IN ?", ids)
		db.Delete(&repository.User{}, "id IN ?", []uuid.UUID{card.UserID, foreign.UserID})
	})

	if err := cards.RecordBlocked(context.Background(), card.ID, 2, "RUSD", "spend_cap exceeded"); err != nil {
		t.Fatalf("record blocked: %v", err)
	}

	entries, err := cards.LedgerByCKBAddress(context.Background(), other, 10)
	if err != nil {
		t.Fatalf("ledger: %v", err)
	}
	if len(entries) != 0 {
		t.Fatalf("entries = %d, want 0 for a wallet that owns no ledger rows", len(entries))
	}
}

func strPtr(s string) *string { return &s }
