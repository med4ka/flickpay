package repository_test

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"github.com/med4ka/flickpay/backend/internal/repository"
)

func TestCreatePairIsIdempotentPerDomain(t *testing.T) {
	db, cards := newCardStore(t)
	pairs := repository.NewPairs(db)
	address := "ckt1qpair" + uuid.NewString()
	card := newLifecycleCard(t, cards, address, 10)

	t.Cleanup(func() {
		db.Where("card_id = ?", card.ID).Delete(&repository.PairedApp{})
		db.Delete(&repository.FlickCard{}, "id = ?", card.ID)
		db.Delete(&repository.User{}, "id = ?", card.UserID)
	})

	first, err := pairs.CreatePair(context.Background(), card.ID, "app.example.xyz", "https://app.example.xyz/x")
	if err != nil {
		t.Fatalf("create pair: %v", err)
	}
	second, err := pairs.CreatePair(context.Background(), card.ID, "app.example.xyz", "https://app.example.xyz/y")
	if err != nil {
		t.Fatalf("create pair again: %v", err)
	}
	if first.ID != second.ID {
		t.Fatalf("pair ids differ: %s vs %s", first.ID, second.ID)
	}
	if second.Status != repository.PairingConnected {
		t.Fatalf("status = %s, want CONNECTED", second.Status)
	}
}

func TestRevokePairIsIdempotent(t *testing.T) {
	db, cards := newCardStore(t)
	pairs := repository.NewPairs(db)
	card := newLifecycleCard(t, cards, "ckt1qpair"+uuid.NewString(), 10)

	pair, err := pairs.CreatePair(context.Background(), card.ID, "dapp.local", "https://dapp.local")
	if err != nil {
		t.Fatalf("create pair: %v", err)
	}

	t.Cleanup(func() {
		db.Where("card_id = ?", card.ID).Delete(&repository.PairedApp{})
		db.Delete(&repository.FlickCard{}, "id = ?", card.ID)
		db.Delete(&repository.User{}, "id = ?", card.UserID)
	})

	revoked, err := pairs.RevokePair(context.Background(), pair.ID)
	if err != nil {
		t.Fatalf("revoke: %v", err)
	}
	if revoked.Status != repository.PairingRevoked || revoked.RevokedAt == nil {
		t.Fatalf("revoked = %+v", revoked)
	}

	again, err := pairs.RevokePair(context.Background(), pair.ID)
	if err != nil {
		t.Fatalf("revoke twice: %v", err)
	}
	if again.Status != repository.PairingRevoked {
		t.Fatalf("status = %s, want REVOKED", again.Status)
	}
	if _, err := pairs.RevokePair(context.Background(), uuid.New()); err == nil {
		t.Fatal("revoking an unknown pairing must fail")
	}
}

func TestRevokePairsByCardClosesEveryLiveSession(t *testing.T) {
	db, cards := newCardStore(t)
	pairs := repository.NewPairs(db)
	address := "ckt1qpair" + uuid.NewString()
	card := newLifecycleCard(t, cards, address, 10)

	for _, domain := range []string{"a.example", "b.example"} {
		if _, err := pairs.CreatePair(context.Background(), card.ID, domain, "https://"+domain); err != nil {
			t.Fatalf("create %s: %v", domain, err)
		}
	}

	t.Cleanup(func() {
		db.Where("card_id = ?", card.ID).Delete(&repository.PairedApp{})
		db.Delete(&repository.FlickCard{}, "id = ?", card.ID)
		db.Delete(&repository.User{}, "id = ?", card.UserID)
	})

	if err := pairs.RevokePairsByCard(context.Background(), card.ID); err != nil {
		t.Fatalf("revoke by card: %v", err)
	}

	rows, err := pairs.PairsByCKBAddress(context.Background(), address, 10)
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	if len(rows) != 2 {
		t.Fatalf("rows = %d, want 2", len(rows))
	}
	for _, row := range rows {
		if row.Status != repository.PairingRevoked {
			t.Fatalf("%s status = %s, want REVOKED", row.Domain, row.Status)
		}
		if row.Remaining() != 10 {
			t.Fatalf("%s remaining = %v, want 10", row.Domain, row.Remaining())
		}
	}
}
