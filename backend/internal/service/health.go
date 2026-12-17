package service

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/med4ka/flickpay/backend/internal/fibernode"
)

const nodeInfoTimeout = 3 * time.Second

// Health reports Fiber node state for the dashboard health panel.
type Health struct {
	node *fibernode.Client
}

// NewHealth returns a health service bound to one node.
func NewHealth(node *fibernode.Client) *Health {
	return &Health{node: node}
}

// NodeInfo proxies node_info to the Fiber node and returns its raw JSON-RPC body.
func (h *Health) NodeInfo(ctx context.Context) (json.RawMessage, *fibernode.RPCError, error) {
	ctx, cancel := context.WithTimeout(ctx, nodeInfoTimeout)
	defer cancel()
	return h.node.NodeInfo(ctx)
}

// ChannelView is one channel with balances already converted to whole units.
type ChannelView struct {
	ChannelID     string  `json:"channel_id"`
	PeerPubkey    string  `json:"peer_pubkey"`
	State         string  `json:"state"`
	Enabled       bool    `json:"enabled"`
	LocalBalance  float64 `json:"local_balance"`
	RemoteBalance float64 `json:"remote_balance"`
	Capacity      float64 `json:"capacity"`
}

// NodeHealth is the body of GET /api/health/node.
type NodeHealth struct {
	Status    string `json:"status"`
	Version   string `json:"version"`
	Pubkey    string `json:"pubkey"`
	ChainHash string `json:"chain_hash"`
	// Addresses are the node's P2P URIs. On Fiber, L1 CKB enters through a
	// channel to one of these, so the top-up panel shows them for funding.
	Addresses    []string      `json:"addresses"`
	PeerCount    int           `json:"peers_count"`
	ChannelCount int           `json:"channel_count"`
	TotalLocal   float64       `json:"total_local_balance"`
	TotalRemote  float64       `json:"total_remote_balance"`
	Channels     []ChannelView `json:"channels"`
	LatencyMs    int           `json:"latency_ms"`
}

// NodeHealth queries node_info and list_channels and merges them into one view.
// A transport failure maps to 503, a JSON-RPC error on a reachable node to 502.
func (s *Health) NodeHealth(ctx context.Context) (*NodeHealth, *APIError) {
	ctx, cancel := context.WithTimeout(ctx, nodeInfoTimeout)
	defer cancel()

	started := time.Now()

	info, rpcErr, err := s.node.NodeStatus(ctx)
	if err != nil {
		return nil, newAPIError(http.StatusServiceUnavailable, "NODE_UNREACHABLE", err.Error())
	}
	if rpcErr != nil {
		return nil, newAPIError(http.StatusBadGateway, "NODE_ERROR", rpcErr.Message)
	}

	channels, rpcErr, err := s.node.ListChannels(ctx)
	if err != nil {
		return nil, newAPIError(http.StatusServiceUnavailable, "NODE_UNREACHABLE", err.Error())
	}
	if rpcErr != nil {
		return nil, newAPIError(http.StatusBadGateway, "NODE_ERROR", rpcErr.Message)
	}

	health := &NodeHealth{
		Status:    "OK",
		Version:   info.Version,
		Pubkey:    info.Pubkey,
		ChainHash: info.ChainHash,
		Addresses: info.Addresses,
		Channels:  make([]ChannelView, 0, len(channels)),
		LatencyMs: int(time.Since(started).Milliseconds()),
	}
	if health.Addresses == nil {
		health.Addresses = []string{}
	}

	// Channel count comes from list_channels (what is actually usable), while the
	// peer count comes from node_info; both are authoritative on the node side.
	health.ChannelCount = len(channels)
	peerCount, err := info.PeerCount()
	if err != nil {
		return nil, newAPIError(http.StatusBadGateway, "NODE_ERROR", "decode peer count: "+err.Error())
	}
	health.PeerCount = peerCount

	for _, ch := range channels {
		local, err := ch.LocalUnits()
		if err != nil {
			return nil, newAPIError(http.StatusBadGateway, "NODE_ERROR", "decode channel balance: "+err.Error())
		}
		remote, err := ch.RemoteUnits()
		if err != nil {
			return nil, newAPIError(http.StatusBadGateway, "NODE_ERROR", "decode channel balance: "+err.Error())
		}
		health.TotalLocal += local
		health.TotalRemote += remote
		health.Channels = append(health.Channels, ChannelView{
			ChannelID:     ch.ChannelID,
			PeerPubkey:    ch.Pubkey,
			State:         ch.State.StateName,
			Enabled:       ch.Enabled,
			LocalBalance:  local,
			RemoteBalance: remote,
			// Display-only sum; unlike the spend cap, nothing is enforced on it.
			Capacity: local + remote,
		})
	}

	return health, nil
}
