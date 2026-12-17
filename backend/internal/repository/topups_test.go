package repository_test

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"github.com/med4ka/flickpay/backend/internal/repository"
)

func newTopupRow(t *testing.T, topups *repository.Topups, address string, amount float64) *repository.Topup {
	t.Helper()

	topup, err := topups.CreateTopup(context.Background(), repository.CreateTopupParams{
		CKBAddress:    address,
		Amount:        amount,
		Currency:      "Fibd",
		InvoiceString: "fibd1test" + uuid.NewString(),
		PaymentHash:   "0x" + uuid.NewString(),
	})
	if err != nil {
		t.Fatalf("create topup: %v", err)
	}
	return topup
}

func TestTopupSettleCreditsVaultExactlyOnce(t *testing.T) {
	db, _ := newCardStore(t)
	topups := repository.NewTopups(db)
	topup := newTopupRow(t, topups, "ckt1qtopup"+uuid.NewString(), 5)

	t.Cleanup(func() {
		db.Delete(&repository.Topup{}, "id = ?", topup.ID)
		db.Delete(&repository.User{}, "id = ?", topup.UserID)
	})

	credited, err := topups.Settle(context.Background(), topup.ID)
	if err != nil {
		t.Fatalf("settle: %v", err)
	}
	if !credited {
		t.Fatal("first settle must credit the vault")
	}

	again, err := topups.Settle(context.Background(), topup.ID)
	if err != nil {
		t.Fatalf("second settle: %v", err)
	}
	if again {
		t.Fatal("a replayed settle must not credit the vault twice")
	}

	var user repository.User
	if err := db.First(&user, "id = ?", topup.UserID).Error; err != nil {
		t.Fatalf("load user: %v", err)
	}
	if user.VaultRUSDBalance != 5 {
		t.Fatalf("vault balance = %v, want 5", user.VaultRUSDBalance)
	}

	var stored repository.Topup
	if err := db.First(&stored, "id = ?", topup.ID).Error; err != nil {
		t.Fatalf("load topup: %v", err)
	}
	if stored.Status != repository.TopupStatusPaid || stored.PaidAt == nil {
		t.Fatalf("stored topup = %s paid_at=%v, want PAID with a timestamp", stored.Status, stored.PaidAt)
	}
}

func TestOpenTopupsOnlyReturnsUnpaid(t *testing.T) {
	db, _ := newCardStore(t)
	topups := repository.NewTopups(db)
	address := "ckt1qtopup" + uuid.NewString()

	open := newTopupRow(t, topups, address, 3)
	paid := newTopupRow(t, topups, address, 4)

	t.Cleanup(func() {
		db.Where("user_id = ?", open.UserID).Delete(&repository.Topup{})
		db.Delete(&repository.User{}, "id = ?", open.UserID)
	})

	if _, err := topups.Settle(context.Background(), paid.ID); err != nil {
		t.Fatalf("settle: %v", err)
	}

	rows, err := topups.OpenTopups(context.Background(), 50)
	if err != nil {
		t.Fatalf("open topups: %v", err)
	}
	seen := map[uuid.UUID]bool{}
	for _, row := range rows {
		if row.UserID == open.UserID {
			seen[row.ID] = true
		}
	}
	if !seen[open.ID] {
		t.Fatal("unpaid top-up missing from the open list")
	}
	if seen[paid.ID] {
		t.Fatal("paid top-up must not be listed as open")
	}
}

func TestMarkTopupStatusIsTerminal(t *testing.T) {
	db, _ := newCardStore(t)
	topups := repository.NewTopups(db)
	topup := newTopupRow(t, topups, "ckt1qtopup"+uuid.NewString(), 2)

	t.Cleanup(func() {
		db.Delete(&repository.Topup{}, "id = ?", topup.ID)
		db.Delete(&repository.User{}, "id = ?", topup.UserID)
	})

	if err := topups.MarkTopupStatus(context.Background(), topup.ID, repository.TopupStatusExpired); err != nil {
		t.Fatalf("mark expired: %v", err)
	}

	credited, err := topups.Settle(context.Background(), topup.ID)
	if err != nil {
		t.Fatalf("settle after expiry: %v", err)
	}
	if credited {
		t.Fatal("an expired invoice must not credit the vault")
	}
}

func TestTopupsByCKBAddressIsScopedToOneWallet(t *testing.T) {
	db, _ := newCardStore(t)
	topups := repository.NewTopups(db)
	mine := "ckt1qtopup" + uuid.NewString()
	other := "ckt1qtopup" + uuid.NewString()

	own := newTopupRow(t, topups, mine, 1)
	foreign := newTopupRow(t, topups, other, 9)

	t.Cleanup(func() {
		db.Where("user_id IN ?", []uuid.UUID{own.UserID, foreign.UserID}).Delete(&repository.Topup{})
		db.Delete(&repository.User{}, "ckb_address IN ?", []string{mine, other})
	})

	rows, err := topups.TopupsByCKBAddress(context.Background(), mine, 10)
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	if len(rows) != 1 || rows[0].ID != own.ID {
		t.Fatalf("rows = %+v, want only %s", rows, own.ID)
	}
}
