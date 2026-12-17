// Package fibernode talks JSON-RPC 2.0 to a local Fiber node (fnn).
package fibernode

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
)

const (
	methodNodeInfo     = "node_info"
	methodListChannels = "list_channels"
	methodNewInvoice   = "new_invoice"
	methodParseInvoice = "parse_invoice"
	methodSendPayment  = "send_payment"
	methodGetPayment   = "get_payment"
	methodGetInvoice   = "get_invoice"
	methodListPeers    = "list_peers"
	methodAbandonChan  = "abandon_channel"
	methodReceiveBTC   = "receive_btc"
	requestID          = 1
	maxBodyBytes       = 1 << 20
	// baseUnitsPerUnit is 1e8 for every Fiber currency (Fibd, Fibt, Fibb).
	baseUnitsPerUnit = 1e8
)

// Client is a thin JSON-RPC client for one fnn node.
type Client struct {
	url  string
	http *http.Client
}

// NewClient returns a client for the given node RPC URL.
func NewClient(url string, timeout time.Duration) *Client {
	return &Client{url: url, http: &http.Client{Timeout: timeout}}
}

// RPCError is a JSON-RPC error object returned by the node.
type RPCError struct {
	Code    int             `json:"code"`
	Message string          `json:"message"`
	Data    json.RawMessage `json:"data,omitempty"`
}

// Error implements the error interface.
func (e *RPCError) Error() string {
	return fmt.Sprintf("fiber rpc error %d: %s", e.Code, e.Message)
}

// MethodNotFound is the JSON-RPC code a node returns for a method it does not
// expose, e.g. CCH calls on a devnet started without an LND backend.
const MethodNotFound = -32601

// envelope is the JSON-RPC 2.0 response wrapper.
type envelope struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      int             `json:"id"`
	Result  json.RawMessage `json:"result"`
	Error   *RPCError       `json:"error"`
}

// NodeInfo is the subset of node_info FlickPay reports to the dashboard.
type NodeInfo struct {
	Version     string   `json:"version"`
	CommitHash  string   `json:"commit_hash"`
	Pubkey      string   `json:"pubkey"`
	NodeName    *string  `json:"node_name"`
	ChainHash   string   `json:"chain_hash"`
	Features    []string `json:"features"`
	Addresses   []string `json:"addresses"`
	ChannelCnt  string   `json:"channel_count"`
	PeerCnt     string   `json:"peers_count"`
	PendingChan string   `json:"pending_channel_count"`
}

// ChannelCount decodes the hex channel_count reported by node_info.
func (n *NodeInfo) ChannelCount() (int, error) { return hexToInt(n.ChannelCnt) }

// PeerCount decodes the hex peers_count reported by node_info.
func (n *NodeInfo) PeerCount() (int, error) { return hexToInt(n.PeerCnt) }

// Channel mirrors one list_channels entry.
type Channel struct {
	ChannelID  string `json:"channel_id"`
	IsPublic   bool   `json:"is_public"`
	IsAcceptor bool   `json:"is_acceptor"`
	IsOneWay   bool   `json:"is_one_way"`
	Pubkey     string `json:"pubkey"`
	State      struct {
		StateName string `json:"state_name"`
	} `json:"state"`
	LocalBalance  string  `json:"local_balance"`  // hex base units
	RemoteBalance string  `json:"remote_balance"` // hex base units
	OfferedTLC    string  `json:"offered_tlc_balance"`
	ReceivedTLC   string  `json:"received_tlc_balance"`
	Enabled       bool    `json:"enabled"`
	FailureDetail *string `json:"failure_detail"`
	CreatedAt     string  `json:"created_at"`
}

// LocalUnits converts the local balance to whole units.
func (c *Channel) LocalUnits() (float64, error) { return hexToUnits(c.LocalBalance) }

// RemoteUnits converts the remote balance to whole units.
func (c *Channel) RemoteUnits() (float64, error) { return hexToUnits(c.RemoteBalance) }

// Invoice is the subset of a parsed fibd1/fibt1 invoice the policy engine needs.
type Invoice struct {
	Currency string `json:"currency"`
	Amount   string `json:"amount"` // hex base units
	Data     struct {
		PaymentHash string `json:"payment_hash"`
		Attrs       []struct {
			PayeePublicKey string `json:"payee_public_key"`
			Description    string `json:"description"`
		} `json:"attrs"`
	} `json:"data"`
}

// PayeePubkey returns the invoice payee, checked against a card's locked recipient.
func (i *Invoice) PayeePubkey() string {
	for _, attr := range i.Data.Attrs {
		if attr.PayeePublicKey != "" {
			return attr.PayeePublicKey
		}
	}
	return ""
}

// Units converts the hex amount to whole units, i.e. base units / 1e8.
func (i *Invoice) Units() (float64, error) { return hexToUnits(i.Amount) }

// NewInvoiceResult is what new_invoice returns: the encoded payment request plus
// the invoice it wraps.
type NewInvoiceResult struct {
	InvoiceAddress string  `json:"invoice_address"`
	Invoice        Invoice `json:"invoice"`
}

// NewInvoiceParams are the inputs for minting an invoice.
type NewInvoiceParams struct {
	Amount      float64
	Description string
	Currency    string
}

// CCHOrder is the CCH order object returned by receive_btc. A devnet without an
// LND backend answers with method-not-found instead, which the service maps to 501.
type CCHOrder struct {
	PaymentHash     string `json:"payment_hash"`
	IncomingInvoice struct {
		Invoice string `json:"invoice"`
	} `json:"incoming_invoice"`
	AmountSats string `json:"amount_sats"`
	FeeSats    string `json:"fee_sats"`
	Status     string `json:"status"`
}

// Payment mirrors send_payment and get_payment results.
// Status is one of Created, Inflight, Success, Failed.
type Payment struct {
	PaymentHash string  `json:"payment_hash"`
	Status      string  `json:"status"`
	Fee         string  `json:"fee"`
	FailedError *string `json:"failed_error"`
}

// Payment status values reported by fnn.
const (
	PaymentCreated  = "Created"
	PaymentInflight = "Inflight"
	PaymentSuccess  = "Success"
	PaymentFailed   = "Failed"
)

// Invoice status values reported by get_invoice.
const (
	InvoiceOpen      = "Open"
	InvoiceReceived  = "Received"
	InvoicePaid      = "Paid"
	InvoiceExpired   = "Expired"
	InvoiceCancelled = "Cancelled"
)

// InvoiceState is what get_invoice returns: the invoice plus its lifecycle state.
type InvoiceState struct {
	InvoiceAddress string  `json:"invoice_address"`
	Status         string  `json:"status"`
	Invoice        Invoice `json:"invoice"`
}

// Call posts one JSON-RPC request. A JSON-RPC error object comes back as rpcErr
// (the transport still succeeded); err covers dial, HTTP status and decode failures.
func (c *Client) Call(ctx context.Context, method string, params []any) (json.RawMessage, *RPCError, error) {
	if params == nil {
		params = []any{}
	}
	body, err := json.Marshal(map[string]any{
		"jsonrpc": "2.0",
		"method":  method,
		"params":  params,
		"id":      requestID,
	})
	if err != nil {
		return nil, nil, err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.url, bytes.NewReader(body))
	if err != nil {
		return nil, nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")

	res, err := c.http.Do(req)
	if err != nil {
		return nil, nil, err
	}
	defer res.Body.Close()

	// Cap the body: a misbehaving node must not be able to exhaust API memory.
	raw, err := io.ReadAll(io.LimitReader(res.Body, maxBodyBytes))
	if err != nil {
		return nil, nil, err
	}
	if res.StatusCode != http.StatusOK {
		return raw, nil, fmt.Errorf("fiber node returned HTTP %d", res.StatusCode)
	}

	var env envelope
	if err := json.Unmarshal(raw, &env); err != nil {
		return raw, nil, fmt.Errorf("decode fiber node response: %w", err)
	}
	return raw, env.Error, nil
}

// NodeInfo returns the raw node_info body so callers can proxy it verbatim.
func (c *Client) NodeInfo(ctx context.Context) (json.RawMessage, *RPCError, error) {
	return c.Call(ctx, methodNodeInfo, nil)
}

// NodeStatus decodes node_info into a typed value.
func (c *Client) NodeStatus(ctx context.Context) (*NodeInfo, *RPCError, error) {
	return decodeResult[NodeInfo](c.Call(ctx, methodNodeInfo, nil))
}

// ListChannels returns every channel the node currently knows about.
func (c *Client) ListChannels(ctx context.Context) ([]Channel, *RPCError, error) {
	raw, rpcErr, err := c.Call(ctx, methodListChannels, []any{map[string]any{}})
	if err != nil || rpcErr != nil {
		return nil, rpcErr, err
	}
	var env struct {
		Result struct {
			Channels []Channel `json:"channels"`
		} `json:"result"`
	}
	if err := json.Unmarshal(raw, &env); err != nil {
		return nil, nil, fmt.Errorf("decode fiber node result: %w", err)
	}
	return env.Result.Channels, nil, nil
}

// ListPendingChannels returns channels still opening (negotiating, funding,
// awaiting ready). list_channels hides these by default, and the dashboard shows
// them so a stuck opening can be abandoned instead of silently disappearing.
func (c *Client) ListPendingChannels(ctx context.Context) ([]Channel, *RPCError, error) {
	raw, rpcErr, err := c.Call(ctx, methodListChannels, []any{map[string]any{"only_pending": true}})
	if err != nil || rpcErr != nil {
		return nil, rpcErr, err
	}
	var env struct {
		Result struct {
			Channels []Channel `json:"channels"`
		} `json:"result"`
	}
	if err := json.Unmarshal(raw, &env); err != nil {
		return nil, nil, fmt.Errorf("decode fiber node result: %w", err)
	}
	return env.Result.Channels, nil, nil
}

// NewInvoice mints an invoice on this node and returns its payment request.
func (c *Client) NewInvoice(ctx context.Context, p NewInvoiceParams) (*NewInvoiceResult, *RPCError, error) {
	params := map[string]any{
		"amount":      fmt.Sprintf("0x%x", int64(p.Amount*baseUnitsPerUnit)),
		"description": p.Description,
		"currency":    p.Currency,
	}
	return decodeResult[NewInvoiceResult](c.Call(ctx, methodNewInvoice, []any{params}))
}

// ParseInvoice decodes an invoice so the policy engine can read amount and payee
// from the node instead of trusting the client.
func (c *Client) ParseInvoice(ctx context.Context, invoice string) (*Invoice, *RPCError, error) {
	raw, rpcErr, err := c.Call(ctx, methodParseInvoice, []any{map[string]string{"invoice": invoice}})
	if err != nil || rpcErr != nil {
		return nil, rpcErr, err
	}
	// parse_invoice nests the payload: {"result":{"invoice":{...}}}.
	var env struct {
		Result struct {
			Invoice Invoice `json:"invoice"`
		} `json:"result"`
	}
	if err := json.Unmarshal(raw, &env); err != nil {
		return nil, nil, fmt.Errorf("decode fiber node result: %w", err)
	}
	return &env.Result.Invoice, nil, nil
}

// SendPayment starts a payment for the given invoice. fnn answers Created, not
// Success, so callers must poll GetPayment before treating money as moved.
func (c *Client) SendPayment(ctx context.Context, invoice string) (*Payment, *RPCError, error) {
	return decodeResult[Payment](c.Call(ctx, methodSendPayment, []any{map[string]string{"invoice": invoice}}))
}

// GetPayment returns the current state of a payment by hash.
func (c *Client) GetPayment(ctx context.Context, paymentHash string) (*Payment, *RPCError, error) {
	return decodeResult[Payment](c.Call(ctx, methodGetPayment, []any{map[string]string{"payment_hash": paymentHash}}))
}

// GetInvoice returns the lifecycle state of an invoice by payment hash. This is
// how a top-up learns it was paid: the node owns the invoice, so its status is
// the only trustworthy signal.
func (c *Client) GetInvoice(ctx context.Context, paymentHash string) (*InvoiceState, *RPCError, error) {
	return decodeResult[InvoiceState](c.Call(ctx, methodGetInvoice, []any{map[string]string{"payment_hash": paymentHash}}))
}

// Peer is one connected peer reported by list_peers.
type Peer struct {
	Pubkey  string `json:"pubkey"`
	Address string `json:"address"`
}

// ListPeers returns the peers this node is currently connected to. Opening a
// channel requires one of them, because the node cannot dial an unknown address.
func (c *Client) ListPeers(ctx context.Context) ([]Peer, *RPCError, error) {
	raw, rpcErr, err := c.Call(ctx, methodListPeers, []any{map[string]any{}})
	if err != nil || rpcErr != nil {
		return nil, rpcErr, err
	}
	var env struct {
		Result struct {
			Peers []Peer `json:"peers"`
		} `json:"result"`
	}
	if err := json.Unmarshal(raw, &env); err != nil {
		return nil, nil, fmt.Errorf("decode fiber node result: %w", err)
	}
	return env.Result.Peers, nil, nil
}

// AbandonChannel drops a channel that never reached Ready, which is how a
// devnet cleans up an opening whose funding transaction never confirmed.
func (c *Client) AbandonChannel(ctx context.Context, channelID string) *RPCError {
	_, rpcErr, err := c.Call(ctx, methodAbandonChan, []any{map[string]string{"channel_id": channelID}})
	if err != nil {
		return &RPCError{Code: -32000, Message: err.Error()}
	}
	return rpcErr
}

// ReceiveBTC opens a CCH order that swaps an incoming BTC Lightning payment into
// a Fiber invoice. Nodes without a CCH module answer MethodNotFound.
func (c *Client) ReceiveBTC(ctx context.Context, fiberPayReq string) (*CCHOrder, *RPCError, error) {
	return decodeResult[CCHOrder](c.Call(ctx, methodReceiveBTC, []any{map[string]string{"fiber_pay_req": fiberPayReq}}))
}

// decodeResult unwraps {"result":...} into T while preserving RPC errors.
func decodeResult[T any](raw json.RawMessage, rpcErr *RPCError, err error) (*T, *RPCError, error) {
	if err != nil || rpcErr != nil {
		return nil, rpcErr, err
	}
	var env struct {
		Result T `json:"result"`
	}
	if err := json.Unmarshal(raw, &env); err != nil {
		return nil, nil, fmt.Errorf("decode fiber node result: %w", err)
	}
	return &env.Result, nil, nil
}

// hexToUnits converts a hex base-unit amount (e.g. "0x5f5e100") to whole units.
func hexToUnits(s string) (float64, error) {
	raw, err := parseHexUint(s)
	if err != nil {
		return 0, fmt.Errorf("amount %q: %w", s, err)
	}
	return float64(raw) / baseUnitsPerUnit, nil
}

// hexToInt converts a hex integer field (counts, not amounts).
func hexToInt(s string) (int, error) {
	if s == "" {
		return 0, nil
	}
	raw, err := parseHexUint(s)
	if err != nil {
		return 0, fmt.Errorf("hex count %q: %w", s, err)
	}
	return int(raw), nil
}

func parseHexUint(s string) (uint64, error) {
	return strconv.ParseUint(strings.TrimPrefix(strings.TrimPrefix(s, "0x"), "0X"), 16, 64)
}
