package handler_test

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// The vault endpoint must reject a missing address before it touches the store,
// so this runs against the real router with a nil DB.
func TestVaultRequiresCKBAddress(t *testing.T) {
	res, err := chargeApp().Test(httptest.NewRequest(http.MethodGet, "/api/vault", nil))
	if err != nil {
		t.Fatalf("request: %v", err)
	}
	defer res.Body.Close()

	body, _ := io.ReadAll(res.Body)
	if res.StatusCode != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400", res.StatusCode)
	}
	if !strings.Contains(string(body), `"code":"INVALID_REQUEST"`) {
		t.Fatalf("body = %s, want INVALID_REQUEST", body)
	}
}

func TestVaultRejectsBlankAddress(t *testing.T) {
	res, err := chargeApp().Test(httptest.NewRequest(http.MethodGet, "/api/vault?ckb_address=%20%20", nil))
	if err != nil {
		t.Fatalf("request: %v", err)
	}
	defer res.Body.Close()

	if res.StatusCode != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400", res.StatusCode)
	}
}
