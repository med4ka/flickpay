package fibernode_test

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/med4ka/flickpay/backend/internal/fibernode"
)

// rpcServer answers every call with body and records the last request.
func rpcServer(t *testing.T, body string) (*httptest.Server, *[]map[string]any) {
	t.Helper()

	var last []map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req map[string]any
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Errorf("decode upstream request: %v", err)
		}
		last = append(last, req)
		io.WriteString(w, body)
	}))
	return srv, &last
}

func TestNewInvoiceSendsHexBaseUnits(t *testing.T) {
	srv, seen := rpcServer(t, `{"jsonrpc":"2.0","id":1,"result":{"invoice_address":"fibd1000000001pabc","invoice":{"currency":"Fibd","amount":"0x5f5e100"}}}`)
	defer srv.Close()

	client := fibernode.NewClient(srv.URL, time.Second)
	res, rpcErr, err := client.NewInvoice(context.Background(), fibernode.NewInvoiceParams{
		Amount:      1.5,
		Description: "top-up",
		Currency:    "Fibd",
	})
	if err != nil || rpcErr != nil {
		t.Fatalf("new_invoice: err=%v rpcErr=%v", err, rpcErr)
	}
	if res.InvoiceAddress != "fibd1000000001pabc" {
		t.Fatalf("invoice_address = %q", res.InvoiceAddress)
	}

	// 1.5 units must travel as 0x8f0d180 (1e8 base units per unit).
	params := (*seen)[0]["params"].([]any)[0].(map[string]any)
	if params["amount"] != "0x8f0d180" {
		t.Fatalf("amount = %v, want 0x8f0d180", params["amount"])
	}
	if params["currency"] != "Fibd" || params["description"] != "top-up" {
		t.Fatalf("params = %v", params)
	}
}

func TestReceiveBTCReportsMethodNotFound(t *testing.T) {
	srv, _ := rpcServer(t, `{"jsonrpc":"2.0","id":1,"error":{"code":-32601,"message":"Method not found"}}`)
	defer srv.Close()

	_, rpcErr, err := fibernode.NewClient(srv.URL, time.Second).ReceiveBTC(context.Background(), "fibd1000000001pabc")
	if err != nil {
		t.Fatalf("transport error: %v", err)
	}
	if rpcErr == nil || rpcErr.Code != fibernode.MethodNotFound {
		t.Fatalf("rpcErr = %+v, want code %d", rpcErr, fibernode.MethodNotFound)
	}
}

func TestListChannelsConvertsBalances(t *testing.T) {
	srv, _ := rpcServer(t, `{"jsonrpc":"2.0","id":1,"result":{"channels":[{"channel_id":"0x01","pubkey":"03838bae","local_balance":"0x5f5e100","remote_balance":"0xbebc200","enabled":true,"state":{"state_name":"CHANNEL_READY"}}]}}`)
	defer srv.Close()

	channels, rpcErr, err := fibernode.NewClient(srv.URL, time.Second).ListChannels(context.Background())
	if err != nil || rpcErr != nil {
		t.Fatalf("list_channels: err=%v rpcErr=%v", err, rpcErr)
	}
	if len(channels) != 1 {
		t.Fatalf("channels = %d, want 1", len(channels))
	}
	local, err := channels[0].LocalUnits()
	if err != nil {
		t.Fatalf("local units: %v", err)
	}
	remote, err := channels[0].RemoteUnits()
	if err != nil {
		t.Fatalf("remote units: %v", err)
	}
	if local != 1 || remote != 2 {
		t.Fatalf("balances = %v/%v, want 1/2", local, remote)
	}
}

func TestNodeStatusDecodesHexCounts(t *testing.T) {
	srv, _ := rpcServer(t, `{"jsonrpc":"2.0","id":1,"result":{"version":"0.9.0-rc7","channel_count":"0x1","peers_count":"0x2","pending_channel_count":"0x0"}}`)
	defer srv.Close()

	info, rpcErr, err := fibernode.NewClient(srv.URL, time.Second).NodeStatus(context.Background())
	if err != nil || rpcErr != nil {
		t.Fatalf("node_info: err=%v rpcErr=%v", err, rpcErr)
	}
	peers, err := info.PeerCount()
	if err != nil {
		t.Fatalf("peer count: %v", err)
	}
	channels, err := info.ChannelCount()
	if err != nil {
		t.Fatalf("channel count: %v", err)
	}
	if peers != 2 || channels != 1 {
		t.Fatalf("counts = %d peers / %d channels, want 2/1", peers, channels)
	}
}
