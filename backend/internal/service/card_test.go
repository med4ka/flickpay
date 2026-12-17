package service_test

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/med4ka/flickpay/backend/internal/config"
	"github.com/med4ka/flickpay/backend/internal/repository"
	"github.com/med4ka/flickpay/backend/internal/service"
)

func TestGenerateAPIKeyIsPrefixedAndRandom(t *testing.T) {
	a, err := service.GenerateAPIKey()
	if err != nil {
		t.Fatalf("generate: %v", err)
	}
	b, err := service.GenerateAPIKey()
	if err != nil {
		t.Fatalf("generate: %v", err)
	}

	if !strings.HasPrefix(a, service.APIKeyPrefix) {
		t.Fatalf("key %q missing prefix %q", a, service.APIKeyPrefix)
	}
	if len(a) != len(service.APIKeyPrefix)+64 {
		t.Fatalf("key length = %d, want %d", len(a), len(service.APIKeyPrefix)+64)
	}
	if a == b {
		t.Fatal("two generated keys must never match")
	}
}

// These rejections happen before the repository is touched, so nil is a valid
// dependency here and proves no DB call leaks through on bad input.
func TestCardServiceRejectsInvalidInput(t *testing.T) {
	cards := service.NewCardService(repository.NewCards(nil), nil)
	ctx := context.Background()

	_, apiErr := cards.CreateCard(ctx, service.CreateCardRequest{SpendCap: 5, ExpiresInHour: 1})
	if apiErr == nil || apiErr.Status != 400 || apiErr.Code != "INVALID_REQUEST" {
		t.Fatalf("missing address = %+v, want 400 INVALID_REQUEST", apiErr)
	}
	_, apiErr = cards.CreateCard(ctx, service.CreateCardRequest{CKBAddress: "ckt1qx", SpendCap: 0, ExpiresInHour: 1})
	if apiErr == nil || apiErr.Status != 400 {
		t.Fatalf("zero cap = %+v, want 400", apiErr)
	}
	_, apiErr = cards.CreateCard(ctx, service.CreateCardRequest{CKBAddress: "ckt1qx", SpendCap: 1, ExpiresInHour: 0})
	if apiErr == nil || apiErr.Status != 400 {
		t.Fatalf("zero expiry = %+v, want 400", apiErr)
	}
	_, apiErr = cards.BurnCard(ctx, "not-a-uuid")
	if apiErr == nil || apiErr.Status != 400 {
		t.Fatalf("bad uuid = %+v, want 400", apiErr)
	}
	_, apiErr = cards.ListCards(ctx, "  ")
	if apiErr == nil || apiErr.Status != 400 {
		t.Fatalf("missing ckb_address = %+v, want 400", apiErr)
	}
}

// TestCardLifecycleTouchesRealDB proves the plaintext token never reaches the
// database: the stored value must equal SHA-256(token), not the token itself.
func TestCardLifecycleTouchesRealDB(t *testing.T) {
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

	cards := service.NewCardService(repository.NewCards(db), nil)
	address := "ckt1qsvc" + time.Now().Format("150405.000000000")
	ctx := context.Background()

	created, apiErr := cards.CreateCard(ctx, service.CreateCardRequest{
		CKBAddress:    address,
		Label:         "svc-test",
		SpendCap:      7.5,
		ExpiresInHour: 24,
	})
	if apiErr != nil {
		t.Fatalf("create: %+v", apiErr)
	}
	cardID, err := uuid.Parse(created.CardID)
	if err != nil {
		t.Fatalf("parse card id: %v", err)
	}
	t.Cleanup(func() {
		db.Where("card_id = ?", cardID).Delete(&repository.Transaction{})
		db.Delete(&repository.FlickCard{}, "id = ?", cardID)
		db.Where("ckb_address = ?", address).Delete(&repository.User{})
	})

	var stored repository.FlickCard
	if err := db.Where("label = ?", "svc-test").First(&stored).Error; err != nil {
		t.Fatalf("reload card: %v", err)
	}
	if stored.Status != repository.CardStatusActive {
		t.Fatalf("status = %s, want ACTIVE", stored.Status)
	}
	if stored.APIKeyHash == nil {
		t.Fatal("api_key_hash must be stored")
	}
	if *stored.APIKeyHash == created.APIKey {
		t.Fatal("plaintext token stored in DB")
	}
	if *stored.APIKeyHash != service.HashAPIKey(created.APIKey) {
		t.Fatal("stored hash is not SHA-256 of the returned token")
	}

	views, apiErr := cards.ListCards(ctx, address)
	if apiErr != nil {
		t.Fatalf("list: %+v", apiErr)
	}
	if len(views) != 1 || views[0].Remaining != 7.5 || views[0].SpentAmount != 0 {
		t.Fatalf("views = %+v, want 1 card with 7.5 remaining", views)
	}

	burned, apiErr := cards.BurnCard(ctx, created.CardID)
	if apiErr != nil {
		t.Fatalf("burn: %+v", apiErr)
	}
	if burned.Status != "BURNED" || burned.ReclaimedAmount != 7.5 {
		t.Fatalf("burned = %+v, want BURNED 7.5", burned)
	}

	if _, apiErr := cards.BurnCard(ctx, created.CardID); apiErr == nil || apiErr.Status != 400 {
		t.Fatalf("second burn = %+v, want 400", apiErr)
	}

	var revoked repository.FlickCard
	if err := db.First(&revoked, "id = ?", created.CardID).Error; err != nil {
		t.Fatalf("reload burned card: %v", err)
	}
	if revoked.APIKeyHash != nil {
		t.Fatal("burn must revoke the stored key hash")
	}
}
