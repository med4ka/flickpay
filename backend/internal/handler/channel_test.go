package handler_test

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// The id is rejected before the node is called, so this runs with a node URL
// that never resolves.
func TestChannelAbandonRejectsBadID(t *testing.T) {
	cases := []struct {
		name string
		path string
	}{
		{"short id", "/api/channels/nope/abandon"},
		{"no 0x prefix", "/api/channels/74b0c628ca5ca4aa0f562f0470abd6e00fcea3c8aa5dd0c0da7c94234116b03a/abandon"},
	}

	app := newApp("http://127.0.0.1:1")
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			res, err := app.Test(httptest.NewRequest(http.MethodPost, tc.path, nil))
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
