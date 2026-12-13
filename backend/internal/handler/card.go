package handler

import (
	"net/http"

	"github.com/gofiber/fiber/v3"

	"github.com/med4ka/flickpay/backend/internal/service"
)

// Card serves the card lifecycle endpoints.
type Card struct {
	cards *service.CardService
}

// NewCard returns a card handler over the given card service.
func NewCard(cards *service.CardService) *Card {
	return &Card{cards: cards}
}

// Create mints a card and returns its one-time API key (POST /api/cards).
func (h *Card) Create(c fiber.Ctx) error {
	var req service.CreateCardRequest
	if err := c.Bind().Body(&req); err != nil {
		return apiError(c, http.StatusBadRequest, "INVALID_REQUEST",
			`body must be {"ckb_address":"...","label":"...","spend_cap":10.00,"expires_in_hours":24}`)
	}

	created, apiErr := h.cards.CreateCard(c.Context(), req)
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.Status(http.StatusCreated).JSON(created)
}

// Burn revokes a card and reclaims its unused limit (POST /api/cards/:id/burn).
func (h *Card) Burn(c fiber.Ctx) error {
	burned, apiErr := h.cards.BurnCard(c.Context(), c.Params("id"))
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.JSON(burned)
}

// List returns every card for ?ckb_address=..., never including the key hash.
func (h *Card) List(c fiber.Ctx) error {
	views, apiErr := h.cards.ListCards(c.Context(), c.Query("ckb_address"))
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.JSON(fiber.Map{"cards": views})
}

// respondAPIError maps a policy error onto {"error":{"code":...,"message":...}}.
func respondAPIError(c fiber.Ctx, apiErr *service.APIError) error {
	return apiError(c, apiErr.Status, apiErr.Code, apiErr.Message)
}
