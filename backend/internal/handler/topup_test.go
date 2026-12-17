package handler_test

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/med4ka/flickpay/backend/internal/repository"
)

// fakeNode answers each JSON-RPC method with a canned body, so handler tests
// exercise the real client/service code without a node.
func fakeNode(t *testing.T, handlers map[string]string) *httptest.Server {
	t.Helper()

	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Method string `json:"method"`
			ID     int    `json:"id"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Errorf("decode upstream request: %v", err)
			return
		}
		body, ok := handlers[req.Method]
		if !ok {
			body = `{"jsonrpc":"2.0","id":1,"error":{"code":-32601,"message":"Method not found"}}`
		}
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, body)
	}))
}

// nodeInfoBody is a trimmed real node_info reply (hex counts included).
const nodeInfoBody = `{"jsonrpc":"2.0","id":1,"result":{"version":"0.9.0-rc7","pubkey":"039db8f1","chain_hash":"0xeac93bcf","channel_count":"0x1","peers_count":"0x1","pending_channel_count":"0x0"}}`

// channels are 1 unit local (0x5f5e100) and 2 units remote (0xbeBC200) against one peer.
const channelsBody = `{"jsonrpc":"2.0","id":1,"result":{"channels":[{"channel_id":"0x00aa","is_public":true,"pubkey":"03838bae","local_balance":"0x5f5e100","remote_balance":"0xbebc200","enabled":true,"state":{"state_name":"CHANNEL_READY"}}]}}`

func decodeJSON(t *testing.T, body io.Reader, dst any) {
	t.Helper()
	raw, _ := io.ReadAll(body)
	if err := json.Unmarshal(raw, dst); err != nil {
		t.Fatalf("decode response %s: %v", raw, err)
	}
}

// postJSON builds a request Fiber's binder accepts (it keys off Content-Type).
func postJSON(path, body string) *http.Request {
	req := httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	return req
}

func TestNodeHealthMergesInfoAndChannels(t *testing.T) {
	node := fakeNode(t, map[string]string{
		"node_info":     nodeInfoBody,
		"list_channels": channelsBody,
	})
	defer node.Close()

	res, err := newApp(node.URL).Test(httptest.NewRequest(http.MethodGet, "/api/health/node", nil))
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	defer res.Body.Close()

	if res.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(res.Body)
		t.Fatalf("status = %d, want 200 (body %s)", res.StatusCode, body)
	}

	var got struct {
		Status      string  `json:"status"`
		Version     string  `json:"version"`
		PeerCount   int     `json:"peers_count"`
		ChannelCnt  int     `json:"channel_count"`
		TotalLocal  float64 `json:"total_local_balance"`
		TotalRemote float64 `json:"total_remote_balance"`
		Channels    []struct {
			State    string  `json:"state"`
			Local    float64 `json:"local_balance"`
			Capacity float64 `json:"capacity"`
		} `json:"channels"`
	}
	decodeJSON(t, res.Body, &got)

	if got.Status != "OK" || got.Version != "0.9.0-rc7" {
		t.Fatalf("status/version = %q/%q", got.Status, got.Version)
	}
	if got.PeerCount != 1 || got.ChannelCnt != 1 || len(got.Channels) != 1 {
		t.Fatalf("counts = peers %d channels %d listed %d", got.PeerCount, got.ChannelCnt, len(got.Channels))
	}
	if got.TotalLocal != 1 || got.TotalRemote != 2 {
		t.Fatalf("totals = %v/%v, want 1/2", got.TotalLocal, got.TotalRemote)
	}
	if ch := got.Channels[0]; ch.State != "CHANNEL_READY" || ch.Local != 1 || ch.Capacity != 3 {
		t.Fatalf("channel = %+v", ch)
	}
}

func TestNodeHealthReturns503WhenNodeDown(t *testing.T) {
	res, err := newApp("http://127.0.0.1:1").Test(httptest.NewRequest(http.MethodGet, "/api/health/node", nil))
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	defer res.Body.Close()

	if res.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want 503", res.StatusCode)
	}
	var got struct {
		Error struct{ Code, Message string } `json:"error"`
	}
	decodeJSON(t, res.Body, &got)
	if got.Error.Code != "NODE_UNREACHABLE" {
		t.Fatalf("code = %q", got.Error.Code)
	}
}

func TestTopupRUSDReturnsInvoiceString(t *testing.T) {
	db := testDB(t)
	address := "ckt1qtophandler" + time.Now().Format("150405.000000")

	var seen struct {
		Params []map[string]any `json:"params"`
	}
	node := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Method string           `json:"method"`
			Params []map[string]any `json:"params"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Errorf("decode upstream request: %v", err)
		}
		seen.Params = req.Params
		io.WriteString(w, `{"jsonrpc":"2.0","id":1,"result":{"invoice_address":"fibd1000000001p4f2654s","invoice":{"currency":"Fibd","amount":"0x5f5e100","data":{"payment_hash":"0x9f2c4d1e7b3a5c8f"}}}}`)
	}))
	defer node.Close()

	t.Cleanup(func() {
		db.Where("payment_hash = ?", "0x9f2c4d1e7b3a5c8f").Delete(&repository.Topup{})
		db.Delete(&repository.User{}, "ckb_address = ?", address)
	})

	body := `{"ckb_address":"` + address + `","amount":1}`
	res, err := newAppWithTopups(node.URL, repository.NewTopups(db)).Test(postJSON("/api/topup/rusd", body))
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	defer res.Body.Close()

	if res.StatusCode != http.StatusCreated {
		raw, _ := io.ReadAll(res.Body)
		t.Fatalf("status = %d, want 201 (body %s)", res.StatusCode, raw)
	}
	var got struct {
		TopupID       string  `json:"topup_id"`
		InvoiceString string  `json:"invoice_string"`
		PaymentHash   string  `json:"payment_hash"`
		Amount        float64 `json:"amount"`
		Status        string  `json:"status"`
	}
	decodeJSON(t, res.Body, &got)
	if got.InvoiceString != "fibd1000000001p4f2654s" {
		t.Fatalf("invoice_string = %q", got.InvoiceString)
	}
	if got.PaymentHash != "0x9f2c4d1e7b3a5c8f" || got.TopupID == "" || got.Status != "OPEN" {
		t.Fatalf("top-up payload = %+v", got)
	}
	if got.Amount != 1 {
		t.Fatalf("amount = %v, want 1", got.Amount)
	}

	// Amount must reach the node as hex base units (1 unit = 0x5f5e100).
	if len(seen.Params) != 1 || seen.Params[0]["amount"] != "0x5f5e100" ||
		seen.Params[0]["currency"] != "Fibd" {
		t.Fatalf("new_invoice params = %v", seen.Params)
	}
}

func TestTopupRUSDRejectsBadInput(t *testing.T) {
	node := fakeNode(t, nil)
	defer node.Close()

	for name, body := range map[string]string{
		"missing address": `{"amount":1}`,
		"zero amount":     `{"ckb_address":"ckt1qtest","amount":0}`,
		"broken json":     `{"ckb_address":`,
	} {
		t.Run(name, func(t *testing.T) {
			res, err := newApp(node.URL).Test(postJSON("/api/topup/rusd", body))
			if err != nil {
				t.Fatalf("request failed: %v", err)
			}
			defer res.Body.Close()

			if res.StatusCode != http.StatusBadRequest {
				t.Fatalf("status = %d, want 400", res.StatusCode)
			}
			var got struct {
				Error struct{ Code, Message string } `json:"error"`
			}
			decodeJSON(t, res.Body, &got)
			if got.Error.Code != "INVALID_REQUEST" || got.Error.Message == "" {
				t.Fatalf("error = %+v", got.Error)
			}
		})
	}
}

func TestTopupLightningReturns501WithoutCCH(t *testing.T) {
	// Devnet node: new_invoice works, receive_btc is not registered.
	node := fakeNode(t, map[string]string{
		"new_invoice": `{"jsonrpc":"2.0","id":1,"result":{"invoice_address":"fibd1000000001pabc","invoice":{"currency":"Fibd","amount":"0x5f5e100"}}}`,
	})
	defer node.Close()

	body := `{"ckb_address":"ckt1qtest","amount":1}`
	res, err := newApp(node.URL).Test(postJSON("/api/topup/lightning", body))
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	defer res.Body.Close()

	if res.StatusCode != http.StatusNotImplemented {
		raw, _ := io.ReadAll(res.Body)
		t.Fatalf("status = %d, want 501 (body %s)", res.StatusCode, raw)
	}
	var got struct {
		Error struct{ Code, Message string } `json:"error"`
	}
	decodeJSON(t, res.Body, &got)
	if got.Error.Code != "CCH_NOT_AVAILABLE" || !strings.Contains(strings.ToLower(got.Error.Message), "cch") {
		t.Fatalf("error = %+v", got.Error)
	}
}
