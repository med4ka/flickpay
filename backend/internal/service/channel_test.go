package service_test

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/med4ka/flickpay/backend/internal/fibernode"
	"github.com/med4ka/flickpay/backend/internal/service"
)

// abandonNode answers abandon_channel with an empty result, which is what a real
// node returns when the channel is dropped.
func abandonNode(t *testing.T, rpcError bool) *httptest.Server {
	t.Helper()

	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Method string           `json:"method"`
			Params []map[string]any `json:"params"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Errorf("decode upstream request: %v", err)
		}
		if req.Method != "abandon_channel" {
			t.Errorf("method = %s, want abandon_channel", req.Method)
		}
		w.Header().Set("Content-Type", "application/json")
		if rpcError {
			io.WriteString(w, `{"jsonrpc":"2.0","id":1,"error":{"code":-32000,"message":"Channel not found"}}`)
			return
		}
		io.WriteString(w, `{"jsonrpc":"2.0","id":1,"result":null}`)
	}))
}

func TestChannelAbandonValidatesID(t *testing.T) {
	node := abandonNode(t, false)
	defer node.Close()

	svc := service.NewChannelService(fibernode.NewClient(node.URL, time.Second))
	if _, apiErr := svc.Abandon(context.Background(), "not-a-channel"); apiErr == nil || apiErr.Status != 400 {
		t.Fatalf("err = %+v, want 400", apiErr)
	}
}

func TestChannelAbandonReportsSuccess(t *testing.T) {
	node := abandonNode(t, false)
	defer node.Close()

	svc := service.NewChannelService(fibernode.NewClient(node.URL, time.Second))
	result, apiErr := svc.Abandon(context.Background(),
		"0x8c7bf2c616662be0a3c860d8d6975a943681298eea672830cdd57313b41f9864")
	if apiErr != nil {
		t.Fatalf("abandon: %+v", apiErr)
	}
	if result.Status != "ABANDONED" {
		t.Fatalf("result = %+v", result)
	}
}

func TestChannelAbandonSurfacesNodeError(t *testing.T) {
	node := abandonNode(t, true)
	defer node.Close()

	svc := service.NewChannelService(fibernode.NewClient(node.URL, time.Second))
	if _, apiErr := svc.Abandon(context.Background(),
		"0x74b0c628ca5ca4aa0f562f0470abd6e00fcea3c8aa5dd0c0da7c94234116b03a"); apiErr == nil || apiErr.Code != "NODE_ERROR" {
		t.Fatalf("err = %+v, want NODE_ERROR", apiErr)
	}
}
