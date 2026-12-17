package handler

import (
	"net/http"

	"github.com/gofiber/fiber/v3"

	"github.com/med4ka/flickpay/backend/internal/service"
)

// Topup serves the RUSD and BTC Lightning top-up paths.
type Topup struct {
	topup *service.Topup
}

// NewTopup returns a top-up handler.
func NewTopup(topup *service.Topup) *Topup {
	return &Topup{topup: topup}
}

// RUSD mints a Fiber invoice for a direct RUSD top-up (POST /api/topup/rusd).
func (h *Topup) RUSD(c fiber.Ctx) error {
	var req service.RUSDRequest
	if err := c.Bind().Body(&req); err != nil {
		return apiError(c, http.StatusBadRequest, "INVALID_REQUEST",
			`body must be {"ckb_address":"...","amount":10.00}`)
	}

	res, apiErr := h.topup.CreateRUSDInvoice(c.Context(), req)
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.Status(http.StatusCreated).JSON(res)
}

// Lightning opens a CCH order for a BTC Lightning top-up (POST /api/topup/lightning).
func (h *Topup) Lightning(c fiber.Ctx) error {
	var req service.LightningRequest
	if err := c.Bind().Body(&req); err != nil {
		return apiError(c, http.StatusBadRequest, "INVALID_REQUEST",
			`body must be {"ckb_address":"...","amount":10.00}`)
	}

	res, apiErr := h.topup.CreateLightningInvoice(c.Context(), req)
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.Status(http.StatusCreated).JSON(res)
}

// List returns the newest invoices for ?ckb_address=... (GET /api/topups).
func (h *Topup) List(c fiber.Ctx) error {
	views, apiErr := h.topup.ListTopups(c.Context(), c.Query("ckb_address"))
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.JSON(fiber.Map{"topups": views})
}

// Status returns one invoice by ?payment_hash=... (GET /api/topup/status).
func (h *Topup) Status(c fiber.Ctx) error {
	view, apiErr := h.topup.TopupStatus(c.Context(), c.Query("payment_hash"))
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.JSON(view)
}
