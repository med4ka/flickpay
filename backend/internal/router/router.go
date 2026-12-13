package router

import (
	"github.com/gofiber/fiber/v3"

	"github.com/med4ka/flickpay/backend/internal/handler"
)

// Register mounts every HTTP route on the app.
func Register(app *fiber.App, h Handlers) {
	api := app.Group("/api")

	api.Get("/health", h.Health.Check)
	api.Get("/health/node", h.Health.Node)

	api.Post("/cards", h.Card.Create)
	api.Get("/cards", h.Card.List)
	api.Post("/cards/:id/burn", h.Card.Burn)

	api.Post("/topup/rusd", h.Topup.RUSD)
	api.Post("/topup/lightning", h.Topup.Lightning)

	api.Post("/v1/charge", h.Charge.Create)
}

// Handlers groups every handler Register mounts, so adding a route does not
// change the signature for every caller.
type Handlers struct {
	Health *handler.Health
	Card   *handler.Card
	Topup  *handler.Topup
	Charge *handler.Charge
}
