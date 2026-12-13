package service

import (
	"context"
	"net/http"
	"strings"

	"github.com/med4ka/flickpay/backend/internal/fibernode"
)

// TopupCurrency is the only currency this devnet accepts for new_invoice. FIBER
// rejects Fibt/Fibb with "Currency must be Fibd with the chain network".
const TopupCurrency = "Fibd"

// Topup is the RUSD top-up path (PRD Plan B): the node mints an invoice the user
// pays, converting their balance into the vault that funds Flick Cards.
type Topup struct {
	node *fibernode.Client
}

// NewTopup returns a top-up service bound to one node.
func NewTopup(node *fibernode.Client) *Topup {
	return &Topup{node: node}
}

// RUSDRequest is the body of POST /api/topup/rusd.
type RUSDRequest struct {
	CKBAddress string  `json:"ckb_address"`
	Amount     float64 `json:"amount"`
}

// InvoiceResult is what the frontend renders as a QR code.
type InvoiceResult struct {
	InvoiceString string `json:"invoice_string"`
}

// CreateRUSDInvoice mints a Fiber invoice for a RUSD top-up.
//
// The invoice is created on the node that will pay it, so the user's payment is
// an ordinary Fiber payment back to the vault.
func (s *Topup) CreateRUSDInvoice(ctx context.Context, req RUSDRequest) (*InvoiceResult, *APIError) {
	address := strings.TrimSpace(req.CKBAddress)
	if address == "" {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "ckb_address is required")
	}
	if req.Amount <= 0 {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "amount must be greater than 0")
	}

	invoice, rpcErr, err := s.node.NewInvoice(ctx, fibernode.NewInvoiceParams{
		Amount:      req.Amount,
		Description: "FlickPay top-up for " + address,
		Currency:    TopupCurrency,
	})
	if err != nil {
		return nil, newAPIError(http.StatusBadGateway, "NODE_UNREACHABLE", err.Error())
	}
	if rpcErr != nil {
		return nil, newAPIError(http.StatusBadGateway, "NODE_ERROR", rpcErr.Message)
	}
	if invoice.InvoiceAddress == "" {
		return nil, newAPIError(http.StatusBadGateway, "NODE_ERROR", "node returned an empty invoice")
	}

	return &InvoiceResult{InvoiceString: invoice.InvoiceAddress}, nil
}

// LightningRequest is the body of POST /api/topup/lightning.
type LightningRequest struct {
	CKBAddress string  `json:"ckb_address"`
	Amount     float64 `json:"amount"`
}

// LightningInvoice is returned once a CCH order is open.
type LightningInvoice struct {
	InvoiceString string `json:"invoice_string"`
	PaymentHash   string `json:"payment_hash"`
}

// CreateLightningInvoice opens a CCH order that turns a BTC Lightning payment
// into a Fiber invoice. It returns 501 when the node has no CCH module, which is
// the case on the local devnet; the call is otherwise ready for a testnet node.
func (s *Topup) CreateLightningInvoice(ctx context.Context, req LightningRequest) (*LightningInvoice, *APIError) {
	address := strings.TrimSpace(req.CKBAddress)
	if address == "" {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "ckb_address is required")
	}
	if req.Amount <= 0 {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "amount must be greater than 0")
	}

	// CCH settles the BTC leg into a Fiber invoice for this node, so the Fiber
	// payee invoice must exist first.
	fiberInvoice, rpcErr, err := s.node.NewInvoice(ctx, fibernode.NewInvoiceParams{
		Amount:      req.Amount,
		Description: "FlickPay CCH top-up for " + address,
		Currency:    TopupCurrency,
	})
	if err != nil {
		return nil, newAPIError(http.StatusBadGateway, "NODE_UNREACHABLE", err.Error())
	}
	if rpcErr != nil {
		return nil, newAPIError(http.StatusBadGateway, "NODE_ERROR", rpcErr.Message)
	}

	order, rpcErr, err := s.node.ReceiveBTC(ctx, fiberInvoice.InvoiceAddress)
	if err != nil {
		return nil, newAPIError(http.StatusBadGateway, "NODE_UNREACHABLE", err.Error())
	}
	if rpcErr != nil {
		if rpcErr.Code == fibernode.MethodNotFound {
			return nil, newAPIError(http.StatusNotImplemented, "CCH_NOT_AVAILABLE",
				"CCH not available in local devnet; receive_btc requires a node with an LND backend")
		}
		return nil, newAPIError(http.StatusBadGateway, "CCH_ERROR", rpcErr.Message)
	}

	return &LightningInvoice{
		InvoiceString: order.IncomingInvoice.Invoice,
		PaymentHash:   order.PaymentHash,
	}, nil
}
