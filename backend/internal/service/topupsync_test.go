package service_test

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/med4ka/flickpay/backend/internal/config"
	"github.com/med4ka/flickpay/backend/internal/fibernode"
	"github.com/med4ka/flickpay/backend/internal/repository"
	"github.com/med4ka/flickpay/backend/internal/service"
)

// invoiceNode answers get_invoice with one fixed status, which is all the sweep
// needs to decide whether an invoice is money or not.
func invoiceNode(t *testing.T, status string) *httptest.Server {
	t.Helper()

	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Method string `json:"method"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Errorf("decode upstream request: %v", err)
		}
		if req.Method != "get_invoice" {
			io.WriteString(w, `{"jsonrpc":"2.0","id":1,"error":{"code":-32601,"message":"Method not found"}}`)
			return
		}
		io.WriteString(w, `{"jsonrpc":"2.0","id":1,"result":{"invoice_address":"fibd1x","status":"`+status+`","invoice":{"currency":"Fibd","amount":"0x5f5e100"}}}`)
	}))
}

func topupSyncStore(t *testing.T) (*gorm.DB, *repository.Topups) {
	t.Helper()

	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set TEST_DATABASE_URL to run against real Postgres")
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
	return db, repository.NewTopups(db)
}

func newSyncTopup(t *testing.T, db *gorm.DB, topups *repository.Topups, amount float64) *repository.Topup {
	t.Helper()

	topup, err := topups.CreateTopup(context.Background(), repository.CreateTopupParams{
		CKBAddress:    "ckt1qsync" + uuid.NewString(),
		Amount:        amount,
		Currency:      "Fibd",
		InvoiceString: "fibd1sync" + uuid.NewString(),
		PaymentHash:   "0x" + uuid.NewString(),
	})
	if err != nil {
		t.Fatalf("create topup: %v", err)
	}
	t.Cleanup(func() {
		db.Where("user_id = ?", topup.UserID).Delete(&repository.Topup{})
		db.Delete(&repository.User{}, "id = ?", topup.UserID)
	})
	return topup
}

func TestTopupSyncCreditsPaidInvoiceOnce(t *testing.T) {
	db, topups := topupSyncStore(t)
	topup := newSyncTopup(t, db, topups, 6)

	node := invoiceNode(t, "Paid")
	defer node.Close()
	sync := service.NewTopupSync(fibernode.NewClient(node.URL, 2*time.Second), topups)
	ctx := context.Background()

	if _, err := sync.SyncOnce(ctx); err != nil {
		t.Fatalf("sync: %v", err)
	}

	var user repository.User
	if err := db.First(&user, "id = ?", topup.UserID).Error; err != nil {
		t.Fatalf("load user: %v", err)
	}
	if user.VaultRUSDBalance != 6 {
		t.Fatalf("vault balance = %v, want 6", user.VaultRUSDBalance)
	}

	var stored repository.Topup
	if err := db.First(&stored, "id = ?", topup.ID).Error; err != nil {
		t.Fatalf("load topup: %v", err)
	}
	if stored.Status != repository.TopupStatusPaid || stored.PaidAt == nil {
		t.Fatalf("stored = %s paid_at=%v, want PAID", stored.Status, stored.PaidAt)
	}

	// A second sweep must not credit the same invoice again.
	if _, err := sync.SyncOnce(ctx); err != nil {
		t.Fatalf("second sync: %v", err)
	}
	if err := db.First(&user, "id = ?", topup.UserID).Error; err != nil {
		t.Fatalf("reload user: %v", err)
	}
	if user.VaultRUSDBalance != 6 {
		t.Fatalf("vault balance after replay = %v, want 6", user.VaultRUSDBalance)
	}
}

func TestTopupSyncMarksExpiredInvoice(t *testing.T) {
	db, topups := topupSyncStore(t)
	topup := newSyncTopup(t, db, topups, 3)

	node := invoiceNode(t, "Expired")
	defer node.Close()
	sync := service.NewTopupSync(fibernode.NewClient(node.URL, 2*time.Second), topups)

	if _, err := sync.SyncOnce(context.Background()); err != nil {
		t.Fatalf("sync: %v", err)
	}

	var stored repository.Topup
	if err := db.First(&stored, "id = ?", topup.ID).Error; err != nil {
		t.Fatalf("load topup: %v", err)
	}
	if stored.Status != repository.TopupStatusExpired {
		t.Fatalf("status = %s, want EXPIRED", stored.Status)
	}

	var user repository.User
	if err := db.First(&user, "id = ?", topup.UserID).Error; err != nil {
		t.Fatalf("load user: %v", err)
	}
	if user.VaultRUSDBalance != 0 {
		t.Fatalf("expired invoice credited %v", user.VaultRUSDBalance)
	}
}

func TestTopupSyncKeepsOpenWhenNodeIsDown(t *testing.T) {
	db, topups := topupSyncStore(t)
	topup := newSyncTopup(t, db, topups, 2)

	sync := service.NewTopupSync(fibernode.NewClient("http://127.0.0.1:1", 500*time.Millisecond), topups)
	if _, err := sync.SyncOnce(context.Background()); err != nil {
		t.Fatalf("sync: %v", err)
	}

	var stored repository.Topup
	if err := db.First(&stored, "id = ?", topup.ID).Error; err != nil {
		t.Fatalf("load topup: %v", err)
	}
	if stored.Status != repository.TopupStatusOpen {
		t.Fatalf("status = %s, want OPEN while the node is unreachable", stored.Status)
	}
}
