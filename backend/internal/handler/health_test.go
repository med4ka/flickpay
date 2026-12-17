package handler_test

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/med4ka/flickpay/backend/internal/fibernode"
	"github.com/med4ka/flickpay/backend/internal/handler"
	"github.com/med4ka/flickpay/backend/internal/repository"
	"github.com/med4ka/flickpay/backend/internal/router"
	"github.com/med4ka/flickpay/backend/internal/service"
)

// newApp wires the real router against nodeURL; topup and card never touch the
// DB in these tests.
func newApp(nodeURL string) *fiber.App {
	return newAppWithTopups(nodeURL, repository.NewTopups(nil))
}

// newAppWithTopups wires the real router against nodeURL and a top-up store. A
// nil store is fine for tests that never reach the invoice path.
func newAppWithTopups(nodeURL string, topups *repository.Topups) *fiber.App {
	node := fibernode.NewClient(nodeURL, time.Second)
	cards := repository.NewCards(nil)
	app := fiber.New()
	router.Register(app, router.Handlers{
		Health:  handler.NewHealth(service.NewHealth(node)),
		Card:    handler.NewCard(service.NewCardService(cards, nil)),
		Pair:    handler.NewPair(service.NewPairService(repository.NewPairs(nil), cards)),
		Channel: handler.NewChannel(service.NewChannelService(node)),
		Topup:   handler.NewTopup(service.NewTopup(node, topups)),
		Charge:  handler.NewCharge(service.NewCharge(node, cards, service.ChargeOptions{})),
	})
	return app
}

func TestHealthProxiesNodeInfo(t *testing.T) {
	const nodeBody = `{"jsonrpc":"2.0","result":{"pubkey":"0xabc","version":"0.10.1"},"id":1}`

	var got map[string]any
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			t.Errorf("method = %s, want POST", r.Method)
		}
		if err := json.NewDecoder(r.Body).Decode(&got); err != nil {
			t.Fatalf("decode upstream request: %v", err)
		}
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, nodeBody)
	}))
	defer upstream.Close()

	res, err := newApp(upstream.URL).Test(httptest.NewRequest(http.MethodGet, "/api/health", nil))
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	defer res.Body.Close()

	body, _ := io.ReadAll(res.Body)
	if res.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want 200", res.StatusCode)
	}
	if string(body) != nodeBody {
		t.Fatalf("body = %s, want verbatim passthrough %s", body, nodeBody)
	}
	if got["jsonrpc"] != "2.0" || got["method"] != "node_info" || got["id"] != float64(1) {
		t.Fatalf("upstream request = %v", got)
	}
	if params, ok := got["params"].([]any); !ok || len(params) != 0 {
		t.Fatalf("params = %v, want []", got["params"])
	}
}

func TestHealthReturns503WhenNodeDown(t *testing.T) {
	// ponytail: port 1 is never listening, so this is a refused connection without a mock.
	res, err := newApp("http://127.0.0.1:1").Test(httptest.NewRequest(http.MethodGet, "/api/health", nil))
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	defer res.Body.Close()

	if res.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want 503", res.StatusCode)
	}
}
