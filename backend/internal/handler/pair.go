package handler

import (
	"net/http"

	"github.com/gofiber/fiber/v3"

	"github.com/med4ka/flickpay/backend/internal/service"
)

// Pair serves the dApp/app pairing endpoints.
type Pair struct {
	pairs *service.PairService
}

// NewPair returns a pairing handler.
func NewPair(pairs *service.PairService) *Pair {
	return &Pair{pairs: pairs}
}

// Create binds a pairing URI to a card (POST /api/connect/pair).
func (h *Pair) Create(c fiber.Ctx) error {
	var req service.PairRequest
	if err := c.Bind().Body(&req); err != nil {
		return apiError(c, http.StatusBadRequest, "INVALID_REQUEST",
			`body must be {"card_id":"...","pairing_uri":"https://app.example.xyz"}`)
	}

	view, apiErr := h.pairs.Pair(c.Context(), req)
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.Status(http.StatusCreated).JSON(view)
}

// List returns every pairing for ?ckb_address=... (GET /api/connect).
func (h *Pair) List(c fiber.Ctx) error {
	views, apiErr := h.pairs.List(c.Context(), c.Query("ckb_address"))
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.JSON(fiber.Map{"pairs": views})
}

// Revoke marks one pairing revoked (POST /api/connect/:id/revoke).
func (h *Pair) Revoke(c fiber.Ctx) error {
	view, apiErr := h.pairs.Revoke(c.Context(), c.Params("id"))
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.JSON(view)
}
