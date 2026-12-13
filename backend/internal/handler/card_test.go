package handler_test

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gofiber/fiber/v3"
)

// Bad input must be rejected before any repository or node call, so this runs
// against the real router with a nil DB.
func TestCardRoutesRejectInvalidInput(t *testing.T) {
	app := chargeApp()

	cases := []struct {
		name   string
		method string
		path   string
		body   string
		code   string
	}{
		{"create missing address", http.MethodPost, "/api/cards", `{"spend_cap":10,"expires_in_hours":24}`, "INVALID_REQUEST"},
		{"create zero cap", http.MethodPost, "/api/cards", `{"ckb_address":"ckt1qx","spend_cap":0,"expires_in_hours":24}`, "INVALID_REQUEST"},
		{"create malformed json", http.MethodPost, "/api/cards", `not json`, "INVALID_REQUEST"},
		{"list without address", http.MethodGet, "/api/cards", "", "INVALID_REQUEST"},
		{"burn bad uuid", http.MethodPost, "/api/cards/not-a-uuid/burn", "", "INVALID_REQUEST"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			var body io.Reader
			if tc.body != "" {
				body = strings.NewReader(tc.body)
			}
			req := httptest.NewRequest(tc.method, tc.path, body)
			if tc.body != "" {
				req.Header.Set(fiber.HeaderContentType, fiber.MIMEApplicationJSON)
			}

			res, err := app.Test(req)
			if err != nil {
				t.Fatalf("request: %v", err)
			}
			defer res.Body.Close()

			raw, _ := io.ReadAll(res.Body)
			if res.StatusCode != http.StatusBadRequest {
				t.Fatalf("status = %d, want 400 (body %s)", res.StatusCode, raw)
			}
			if !strings.Contains(string(raw), `"code":"`+tc.code+`"`) {
				t.Fatalf("body = %s, want code %s", raw, tc.code)
			}
		})
	}
}
