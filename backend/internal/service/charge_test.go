package service_test

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"testing"

	"github.com/med4ka/flickpay/backend/internal/service"
)

func TestHashAPIKeyIsSHA256(t *testing.T) {
	const token = "flk_live_deadbeef"
	sum := sha256.Sum256([]byte(token))

	if got, want := service.HashAPIKey(token), hex.EncodeToString(sum[:]); got != want {
		t.Fatalf("HashAPIKey = %s, want %s", got, want)
	}
	if service.HashAPIKey(token) == token {
		t.Fatal("stored hash must never equal the bearer token")
	}
}

// A token without the flk_live_ prefix is rejected before any DB or node call,
// so this runs with nil dependencies.
func TestChargeRejectsWrongTokenPrefix(t *testing.T) {
	charge := service.NewCharge(nil, nil, service.ChargeOptions{})

	_, err := charge.Charge(context.Background(), "sk_live_nope", "fibt1whatever")

	var apiErr *service.APIError
	if !errors.As(err, &apiErr) {
		t.Fatalf("err = %v, want *service.APIError", err)
	}
	if apiErr.Status != http.StatusUnauthorized || apiErr.Code != "UNAUTHORIZED" {
		t.Fatalf("api error = %d %s, want 401 UNAUTHORIZED", apiErr.Status, apiErr.Code)
	}
}
