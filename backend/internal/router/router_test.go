package router_test

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gofiber/fiber/v3"

	"github.com/med4ka/flickpay/backend/internal/fibernode"
	"github.com/med4ka/flickpay/backend/internal/handler"
	"github.com/med4ka/flickpay/backend/internal/repository"
	"github.com/med4ka/flickpay/backend/internal/router"
	"github.com/med4ka/flickpay/backend/internal/service"
)

const (
	allowedOrigin   = "http://localhost:3000"
	foreignOrigin   = "http://evil.example"
	preflightPath   = "/api/v1/charge"
	corsAllowOrigin = "Access-Control-Allow-Origin"
)

// newTestApp mounts the real route table. Handlers point at a closed port and a
// nil card repository, so nothing here reaches a node or a database.
func newTestApp() *fiber.App {
	node := fibernode.NewClient("http://127.0.0.1:1", time.Second)
	cards := repository.NewCards(nil)
	pairs := repository.NewPairs(nil)
	app := fiber.New()
	router.Register(app, router.Handlers{
		Health:  handler.NewHealth(service.NewHealth(node)),
		Card:    handler.NewCard(service.NewCardService(cards, pairs)),
		Vault:   handler.NewVault(service.NewVaultService(cards, nil, nil)),
		Pair:    handler.NewPair(service.NewPairService(pairs, cards)),
		Channel: handler.NewChannel(service.NewChannelService(node)),
		Topup:   handler.NewTopup(service.NewTopup(node, repository.NewTopups(nil))),
		Charge:  handler.NewCharge(service.NewCharge(node, cards, service.ChargeOptions{})),
	})
	return app
}

// preflight builds the OPTIONS request a browser sends before a JSON POST that
// carries a card token.
func preflight(origin string) *http.Request {
	req := httptest.NewRequest(http.MethodOptions, preflightPath, nil)
	req.Header.Set(fiber.HeaderOrigin, origin)
	req.Header.Set(fiber.HeaderAccessControlRequestMethod, fiber.MethodPost)
	req.Header.Set(fiber.HeaderAccessControlRequestHeaders,
		strings.Join([]string{fiber.HeaderAuthorization, fiber.HeaderContentType}, ","))
	return req
}

func TestCORSPreflightAllowsDashboard(t *testing.T) {
	res, err := newTestApp().Test(preflight(allowedOrigin))
	if err != nil {
		t.Fatalf("preflight failed: %v", err)
	}
	defer res.Body.Close()

	if res.StatusCode != http.StatusNoContent {
		t.Fatalf("status = %d, want 204", res.StatusCode)
	}
	if got := res.Header.Get(corsAllowOrigin); got != allowedOrigin {
		t.Fatalf("%s = %q, want %q", corsAllowOrigin, got, allowedOrigin)
	}

	methods := res.Header.Get("Access-Control-Allow-Methods")
	for _, want := range []string{fiber.MethodGet, fiber.MethodPost} {
		if !strings.Contains(methods, want) {
			t.Errorf("Allow-Methods = %q, missing %s", methods, want)
		}
	}

	headers := strings.ToLower(res.Header.Get("Access-Control-Allow-Headers"))
	for _, want := range []string{strings.ToLower(fiber.HeaderAuthorization), strings.ToLower(fiber.HeaderContentType)} {
		if !strings.Contains(headers, want) {
			t.Errorf("Allow-Headers = %q, missing %s", headers, want)
		}
	}
}

func TestCORSAllowsSimpleRequestFromDashboard(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/health", nil)
	req.Header.Set(fiber.HeaderOrigin, allowedOrigin)

	res, err := newTestApp().Test(req)
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	defer res.Body.Close()

	// The node is down, so the handler answers 503; the CORS header must be
	// there anyway, otherwise the browser hides the error from the dashboard.
	if got := res.Header.Get(corsAllowOrigin); got != allowedOrigin {
		t.Fatalf("%s = %q, want %q", corsAllowOrigin, got, allowedOrigin)
	}
}

func TestCORSRejectsForeignOrigin(t *testing.T) {
	res, err := newTestApp().Test(preflight(foreignOrigin))
	if err != nil {
		t.Fatalf("preflight failed: %v", err)
	}
	defer res.Body.Close()

	if got := res.Header.Get(corsAllowOrigin); got != "" {
		t.Fatalf("%s = %q, want no header for a foreign origin", corsAllowOrigin, got)
	}
}
