package handler_test

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"
)

// Every case below is rejected before a repository or node call, so this runs
// against the real router with nil stores.
func TestPairAndTopupRoutesRejectInvalidInput(t *testing.T) {
	cardID := uuid.NewString()

	cases := []struct {
		name string
		req  *http.Request
	}{
		{"pair without card", postJSON("/api/connect/pair", `{}`)},
		{"pair with bad card id", postJSON("/api/connect/pair", `{"card_id":"nope","pairing_uri":"https://a.example"}`)},
		{"pair with empty uri", postJSON("/api/connect/pair", `{"card_id":"`+cardID+`","pairing_uri":"   "}`)},
		{"list pairs without address", httptest.NewRequest(http.MethodGet, "/api/connect", nil)},
		{"revoke with bad id", httptest.NewRequest(http.MethodPost, "/api/connect/not-a-uuid/revoke", nil)},
		{"list topups without address", httptest.NewRequest(http.MethodGet, "/api/topups", nil)},
		{"status without payment hash", httptest.NewRequest(http.MethodGet, "/api/topup/status", nil)},
	}

	app := newApp("http://127.0.0.1:1")
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			res, err := app.Test(tc.req)
			if err != nil {
				t.Fatalf("request failed: %v", err)
			}
			defer res.Body.Close()

			raw, _ := io.ReadAll(res.Body)
			if res.StatusCode != http.StatusBadRequest {
				t.Fatalf("status = %d, want 400 (body %s)", res.StatusCode, raw)
			}
			if !strings.Contains(string(raw), `"code":"INVALID_REQUEST"`) {
				t.Fatalf("body = %s, want INVALID_REQUEST", raw)
			}
		})
	}
}
