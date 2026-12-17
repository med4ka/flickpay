package service

import (
	"context"
	"net/http"
	"strings"

	"github.com/med4ka/flickpay/backend/internal/fibernode"
)

// ChannelService inspects and cleans up channels on the vault node. Opening a
// channel is an operator action: the node signs the L1 funding transaction with
// its own key, so there is no user-facing "deposit" here.
type ChannelService struct {
	node *fibernode.Client
}

// NewChannelService returns a channel service bound to one node.
func NewChannelService(node *fibernode.Client) *ChannelService {
	return &ChannelService{node: node}
}

// AbandonResult is the body of POST /api/channels/:id/abandon.
type AbandonResult struct {
	ChannelID string `json:"channel_id"`
	Status    string `json:"status"`
}

// Abandon drops a channel that never reached Ready. A devnet whose dev chain is
// not mining leaves openings stuck in NegotiatingFunding, and this is how they
// are cleared without restarting the network.
func (s *ChannelService) Abandon(ctx context.Context, channelID string) (*AbandonResult, *APIError) {
	id := strings.TrimSpace(channelID)
	if len(id) < 10 || !strings.HasPrefix(id, "0x") {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST",
			"channel_id must be a 0x-prefixed channel id")
	}

	if rpcErr := s.node.AbandonChannel(ctx, id); rpcErr != nil {
		return nil, newAPIError(http.StatusBadGateway, "NODE_ERROR", rpcErr.Message)
	}
	return &AbandonResult{ChannelID: id, Status: "ABANDONED"}, nil
}
