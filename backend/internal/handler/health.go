package handler

import (
	"github.com/gofiber/fiber/v3"

	"github.com/med4ka/flickpay/backend/internal/service"
)

// Health serves node reachability and channel liquidity.
type Health struct {
	health *service.Health
}

// NewHealth returns a health handler.
func NewHealth(health *service.Health) *Health {
	return &Health{health: health}
}

// Check returns the Fiber node's node_info response verbatim.
func (h *Health) Check(c fiber.Ctx) error {
	raw, rpcErr, err := h.health.NodeInfo(c.Context())
	switch {
	case err != nil:
		return apiError(c, fiber.StatusServiceUnavailable, "NODE_UNREACHABLE", err.Error())
	case rpcErr != nil:
		return c.Status(fiber.StatusBadGateway).Type("json").Send(raw)
	default:
		return c.Status(fiber.StatusOK).Type("json").Send(raw)
	}
}

// Node returns node_info merged with channels, pending openings and peers.
func (h *Health) Node(c fiber.Ctx) error {
	node, apiErr := h.health.NodeHealth(c.Context())
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.JSON(node)
}
