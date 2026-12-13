package repository_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/med4ka/flickpay/backend/internal/repository"
)

func newLifecycleCard(t *testing.T, cards *repository.Cards, ckbAddress string, spendCap float64) *repository.FlickCard {
	t.Helper()

	hash := "hash-" + uuid.NewString()
	card, err := cards.CreateCard(context.Background(), repository.CreateCardParams{
		CKBAddress: ckbAddress,
		Label:      "lifecycle",
		SpendCap:   spendCap,
		ExpiresAt:  time.Now().Add(time.Hour),
		APIKeyHash: hash,
	})
	if err != nil {
		t.Fatalf("create card: %v", err)
	}
	return card
}

func TestCreateCardReusesUserByAddress(t *testing.T) {
	db, cards := newCardStore(t)
	address := "ckt1qlifecycle" + uuid.NewString()

	first := newLifecycleCard(t, cards, address, 10)
	second := newLifecycleCard(t, cards, address, 5)

	if first.UserID != second.UserID {
		t.Fatalf("user ids differ: %s vs %s", first.UserID, second.UserID)
	}
	if first.Status != repository.CardStatusActive || first.Asset != repository.AssetRUSD {
		t.Fatalf("new card = %s/%s, want ACTIVE/RUSD", first.Status, first.Asset)
	}
	if first.APIKeyHash == nil || *first.APIKeyHash == "" {
		t.Fatal("api key hash must be stored")
	}
	if first.SpentAmount != 0 || first.ReservedAmount != 0 {
		t.Fatalf("spent/reserved = %v/%v, want 0/0", first.SpentAmount, first.ReservedAmount)
	}

	t.Cleanup(func() {
		db.Where("card_id IN ?", []uuid.UUID{first.ID, second.ID}).Delete(&repository.Transaction{})
		db.Delete(&repository.FlickCard{}, "id IN ?", []uuid.UUID{first.ID, second.ID})
		db.Delete(&repository.User{}, "id = ?", first.UserID)
	})
}

func TestCreateCardRejectsNonPositiveCap(t *testing.T) {
	_, cards := newCardStore(t)

	hash := "hash-" + uuid.NewString()
	_, err := cards.CreateCard(context.Background(), repository.CreateCardParams{
		CKBAddress: "ckt1q" + uuid.NewString(),
		SpendCap:   0,
		ExpiresAt:  time.Now().Add(time.Hour),
		APIKeyHash: hash,
	})
	if !errors.Is(err, repository.ErrInvalidAmount) {
		t.Fatalf("err = %v, want ErrInvalidAmount", err)
	}
}

func TestBurnCardReclaimsRemainingAndRevokesKey(t *testing.T) {
	db, cards := newCardStore(t)
	address := "ckt1qburn" + uuid.NewString()
	card := newLifecycleCard(t, cards, address, 10)
	t.Cleanup(func() {
		db.Where("card_id = ?", card.ID).Delete(&repository.Transaction{})
		db.Delete(&repository.FlickCard{}, "id = ?", card.ID)
		db.Delete(&repository.User{}, "id = ?", card.UserID)
	})

	// Spend 4.00 of the 10.00 cap, leaving 6.00 reclaimable.
	if _, err := cards.Reserve(context.Background(), card.ID, 4); err != nil {
		t.Fatalf("reserve: %v", err)
	}
	if err := cards.Settle(context.Background(), card.ID, 4, repository.AssetRUSD, "0xburn", 10); err != nil {
		t.Fatalf("settle: %v", err)
	}

	result, err := cards.BurnCard(context.Background(), card.ID)
	if err != nil {
		t.Fatalf("burn: %v", err)
	}
	if result.Reclaimed != 6 {
		t.Fatalf("reclaimed = %v, want 6", result.Reclaimed)
	}

	got := reload(t, db, card.ID)
	if got.Status != repository.CardStatusBurned {
		t.Fatalf("status = %s, want BURNED", got.Status)
	}
	if got.APIKeyHash != nil {
		t.Fatal("api_key_hash must be revoked on burn")
	}

	var ledger repository.Transaction
	if err := db.Where("card_id = ? AND direction = ?", card.ID, repository.DirectionBurnReclaim).
		First(&ledger).Error; err != nil {
		t.Fatalf("reclaim row: %v", err)
	}
	if ledger.Status != repository.TxStatusSettled || ledger.Amount != 6 {
		t.Fatalf("reclaim row = %+v", ledger)
	}
}

func TestBurnCardTwiceIsRejected(t *testing.T) {
	db, cards := newCardStore(t)
	address := "ckt1qburn2" + uuid.NewString()
	card := newLifecycleCard(t, cards, address, 3)
	t.Cleanup(func() {
		db.Where("card_id = ?", card.ID).Delete(&repository.Transaction{})
		db.Delete(&repository.FlickCard{}, "id = ?", card.ID)
		db.Delete(&repository.User{}, "id = ?", card.UserID)
	})

	if _, err := cards.BurnCard(context.Background(), card.ID); err != nil {
		t.Fatalf("first burn: %v", err)
	}
	if _, err := cards.BurnCard(context.Background(), card.ID); !errors.Is(err, repository.ErrCardAlreadyBurned) {
		t.Fatalf("second burn err = %v, want ErrCardAlreadyBurned", err)
	}
}

func TestBurnCardUnknownIDIsNotFound(t *testing.T) {
	_, cards := newCardStore(t)

	if _, err := cards.BurnCard(context.Background(), uuid.New()); !errors.Is(err, repository.ErrCardNotFound) {
		t.Fatalf("burn err = %v, want ErrCardNotFound", err)
	}
}

func TestListByCKBAddressFiltersOwner(t *testing.T) {
	db, cards := newCardStore(t)
	owner := "ckt1qlist" + uuid.NewString()
	other := "ckt1qother" + uuid.NewString()

	mine := newLifecycleCard(t, cards, owner, 1)
	also := newLifecycleCard(t, cards, owner, 2)
	theirs := newLifecycleCard(t, cards, other, 3)
	t.Cleanup(func() {
		ids := []uuid.UUID{mine.ID, also.ID, theirs.ID}
		db.Where("card_id IN ?", ids).Delete(&repository.Transaction{})
		db.Delete(&repository.FlickCard{}, "id IN ?", ids)
		db.Where("ckb_address IN ?", []string{owner, other}).Delete(&repository.User{})
	})

	list, err := cards.ListByCKBAddress(context.Background(), owner)
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	if len(list) != 2 {
		t.Fatalf("cards = %d, want 2", len(list))
	}
	for _, card := range list {
		if card.UserID != mine.UserID {
			t.Fatalf("listed card owned by %s, want %s", card.UserID, mine.UserID)
		}
	}
}
