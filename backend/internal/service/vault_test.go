package service_test

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/med4ka/flickpay/backend/internal/fibernode"
	"github.com/med4ka/flickpay/backend/internal/repository"
	"github.com/med4ka/flickpay/backend/internal/service"
)

func walletAddressOf(t *testing.T, db *gorm.DB, userID uuid.UUID) string {
	t.Helper()

	var user repository.User
	if err := db.First(&user, "id = ?", userID).Error; err != nil {
		t.Fatalf("load user: %v", err)
	}
	return user.CKBAddress
}

func TestVaultSummaryCountsSettledTopup(t *testing.T) {
	db, topups := topupSyncStore(t)
	cards := repository.NewCards(db)
	topup := newSyncTopup(t, db, topups, 3)

	if _, err := topups.Settle(context.Background(), topup.ID); err != nil {
		t.Fatalf("settle: %v", err)
	}

	address := walletAddressOf(t, db, topup.UserID)
	view, apiErr := service.NewVaultService(cards, topups, nil).VaultSummary(context.Background(), address)
	if apiErr != nil {
		t.Fatalf("vault: %v", apiErr)
	}

	if view.VaultRUSDBalance != 3 {
		t.Fatalf("balance = %v, want 3", view.VaultRUSDBalance)
	}
	if len(view.Ledger) != 1 || view.Ledger[0].Direction != "TOPUP_RUSD" {
		t.Fatalf("ledger = %+v, want one TOPUP_RUSD row", view.Ledger)
	}
	if view.Ledger[0].Amount != 3 || view.Ledger[0].Status != "PAID" {
		t.Fatalf("top-up row = %+v, want 3 PAID", view.Ledger[0])
	}
}

// The vault read settles its own wallet first, so a payment the dashboard just
// made is already reflected instead of waiting for the background sweep.
func TestVaultSummarySettlesOpenInvoiceBeforeReading(t *testing.T) {
	db, topups := topupSyncStore(t)
	cards := repository.NewCards(db)
	topup := newSyncTopup(t, db, topups, 4)

	node := invoiceNode(t, "Paid")
	defer node.Close()
	sync := service.NewTopupSync(fibernode.NewClient(node.URL, 2*time.Second), topups)

	address := walletAddressOf(t, db, topup.UserID)
	view, apiErr := service.NewVaultService(cards, topups, sync).VaultSummary(context.Background(), address)
	if apiErr != nil {
		t.Fatalf("vault: %v", apiErr)
	}
	if view.VaultRUSDBalance != 4 {
		t.Fatalf("balance = %v, want 4 after the read-time sweep", view.VaultRUSDBalance)
	}

	var stored repository.Topup
	if err := db.First(&stored, "id = ?", topup.ID).Error; err != nil {
		t.Fatalf("load topup: %v", err)
	}
	if stored.Status != repository.TopupStatusPaid {
		t.Fatalf("status = %s, want PAID", stored.Status)
	}
}

func TestVaultSummaryRejectsMissingAddress(t *testing.T) {
	view, apiErr := service.NewVaultService(nil, nil, nil).VaultSummary(context.Background(), "  ")
	if apiErr == nil || apiErr.Status != 400 {
		t.Fatalf("err = %+v, want 400", apiErr)
	}
	if view != nil {
		t.Fatalf("view = %+v, want nil", view)
	}
}
