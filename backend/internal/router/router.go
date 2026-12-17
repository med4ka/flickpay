package router

import (
	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/cors"

	"github.com/med4ka/flickpay/backend/internal/handler"
)

const (
	// allowedOrigin is the Next.js dev server that calls this API from the
	// browser. One explicit origin, not "*", so no other site can read a
	// response that carries a card token.
	allowedOrigin = "http://localhost:3000"
)

// CORS returns the middleware that lets the dashboard call the API from the
// browser. Methods are limited to what the routes use, and headers to the two
// a request actually sends: Authorization for the card token and Content-Type
// for the JSON body. Content-Type must be listed even though it looks like a
// simple header: a JSON POST makes the preflight ask for it, and the browser
// blocks the request when the answer omits it.
func CORS() fiber.Handler {
	return cors.New(cors.Config{
		AllowOrigins: []string{allowedOrigin},
		AllowMethods: []string{fiber.MethodGet, fiber.MethodPost},
		AllowHeaders: []string{fiber.HeaderAuthorization, fiber.HeaderContentType},
	})
}

// Register mounts every HTTP route on the app.
func Register(app *fiber.App, h Handlers) {
	app.Use(CORS())

	api := app.Group("/api")

	api.Get("/health", h.Health.Check)
	api.Get("/health/node", h.Health.Node)

	api.Post("/cards", h.Card.Create)
	api.Get("/cards", h.Card.List)
	api.Post("/cards/:id/burn", h.Card.Burn)

	api.Get("/vault", h.Vault.Summary)

	api.Post("/connect/pair", h.Pair.Create)
	api.Get("/connect", h.Pair.List)
	api.Post("/connect/:id/revoke", h.Pair.Revoke)

	api.Post("/topup/rusd", h.Topup.RUSD)
	api.Get("/topups", h.Topup.List)
	api.Get("/topup/status", h.Topup.Status)
	api.Post("/topup/lightning", h.Topup.Lightning)

	api.Post("/channels/:id/abandon", h.Channel.Abandon)

	api.Post("/v1/charge", h.Charge.Create)
}

// Handlers groups every handler Register mounts, so adding a route does not
// change the signature for every caller.
type Handlers struct {
	Health  *handler.Health
	Card    *handler.Card
	Vault   *handler.Vault
	Pair    *handler.Pair
	Channel *handler.Channel
	Topup   *handler.Topup
	Charge  *handler.Charge
}
