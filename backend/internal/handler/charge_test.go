package handler_test

import (
	"io"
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

// chargeApp wires the real router; node is unreachable and the card store is
// nil, which proves the rejections below happen before any lookup or RPC.
func chargeApp() *fiber.App {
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

func TestChargeRequiresBearerToken(t *testing.T) {
	res, err := chargeApp().Test(httptest.NewRequest(http.MethodPost, "/api/v1/charge",
		strings.NewReader(`{"invoice":"fibt1x"}`)))
	if err != nil {
		t.Fatalf("request: %v", err)
	}
	defer res.Body.Close()

	body, _ := io.ReadAll(res.Body)
	if res.StatusCode != http.StatusUnauthorized {
		t.Fatalf("status = %d, want 401", res.StatusCode)
	}
	if !strings.Contains(string(body), `"code":"UNAUTHORIZED"`) {
		t.Fatalf("body = %s, want UNAUTHORIZED code", body)
	}
}

func TestChargeRejectsMalformedBody(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/charge", strings.NewReader(`not json`))
	req.Header.Set(fiber.HeaderAuthorization, "Bearer flk_live_test")

	res, err := chargeApp().Test(req)
	if err != nil {
		t.Fatalf("request: %v", err)
	}
	defer res.Body.Close()

	body, _ := io.ReadAll(res.Body)
	if res.StatusCode != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400", res.StatusCode)
	}
	if !strings.Contains(string(body), `"code":"INVALID_REQUEST"`) {
		t.Fatalf("body = %s, want INVALID_REQUEST code", body)
	}
}
