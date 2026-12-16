package handler

import (
	"github.com/gofiber/fiber/v3"

	"github.com/med4ka/flickpay/backend/internal/service"
)

// Vault serves the dashboard summary: owner balance, card totals, ledger feed.
type Vault struct {
	vault *service.VaultService
}

// NewVault returns a vault handler.
func NewVault(vault *service.VaultService) *Vault {
	return &Vault{vault: vault}
}

// Summary returns the vault view for ?ckb_address=... (GET /api/vault).
func (h *Vault) Summary(c fiber.Ctx) error {
	view, apiErr := h.vault.VaultSummary(c.Context(), c.Query("ckb_address"))
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.JSON(view)
}
