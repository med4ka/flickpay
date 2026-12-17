package handler

import (
	"github.com/gofiber/fiber/v3"

	"github.com/med4ka/flickpay/backend/internal/service"
)

// Channel serves the CKB Native channel endpoints.
type Channel struct {
	channels *service.ChannelService
}

// NewChannel returns a channel handler.
func NewChannel(channels *service.ChannelService) *Channel {
	return &Channel{channels: channels}
}

// Abandon drops a channel that never reached Ready (POST /api/channels/:id/abandon).
func (h *Channel) Abandon(c fiber.Ctx) error {
	result, apiErr := h.channels.Abandon(c.Context(), c.Params("id"))
	if apiErr != nil {
		return respondAPIError(c, apiErr)
	}
	return c.JSON(result)
}
