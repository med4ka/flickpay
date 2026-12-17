package service

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/med4ka/flickpay/backend/internal/fibernode"
	"github.com/med4ka/flickpay/backend/internal/repository"
)

// TopupCurrency is the only currency this devnet accepts for new_invoice. FIBER
// rejects Fibt/Fibb with "Currency must be Fibd with the chain network".
const TopupCurrency = "Fibd"

// topupListLimit caps the invoice history the dashboard renders.
const topupListLimit = 25

// Topup is the RUSD top-up path (PRD Plan B): the node mints an invoice the user
// pays, converting their balance into the vault that funds Flick Cards.
type Topup struct {
	node   *fibernode.Client
	topups *repository.Topups
}

// NewTopup returns a top-up service bound to one node and one invoice table.
func NewTopup(node *fibernode.Client, topups *repository.Topups) *Topup {
	return &Topup{node: node, topups: topups}
}

// RUSDRequest is the body of POST /api/topup/rusd.
type RUSDRequest struct {
	CKBAddress string  `json:"ckb_address"`
	Amount     float64 `json:"amount"`
}

// InvoiceResult is what the frontend renders as a QR code. The payment hash is
// returned so the client can watch the invoice without another round trip.
type InvoiceResult struct {
	TopupID       string  `json:"topup_id"`
	InvoiceString string  `json:"invoice_string"`
	PaymentHash   string  `json:"payment_hash"`
	Amount        float64 `json:"amount"`
	Asset         string  `json:"asset"`
	Currency      string  `json:"currency"`
	Source        string  `json:"source"`
	Status        string  `json:"status"`
	CreatedAt     string  `json:"created_at"`
}

// TopupView is one invoice in the dashboard history.
type TopupView struct {
	TopupID       string  `json:"topup_id"`
	Amount        float64 `json:"amount"`
	Asset         string  `json:"asset"`
	Currency      string  `json:"currency"`
	Source        string  `json:"source"`
	InvoiceString string  `json:"invoice_string"`
	PaymentHash   string  `json:"payment_hash"`
	Status        string  `json:"status"`
	PaidAt        *string `json:"paid_at"`
	CreatedAt     string  `json:"created_at"`
}

// CreateRUSDInvoice mints a Fiber invoice for a RUSD top-up and records it as
// OPEN, so the poller can credit the vault once the node reports it paid.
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

	return s.record(ctx, address, req.Amount, invoice.InvoiceAddress, invoice.Invoice.Data.PaymentHash, "rusd")
}

// LightningRequest is the body of POST /api/topup/lightning.
type LightningRequest struct {
	CKBAddress string  `json:"ckb_address"`
	Amount     float64 `json:"amount"`
}

// CreateLightningInvoice opens a CCH order that turns a BTC Lightning payment
// into a Fiber invoice. It returns 501 when the node has no CCH module, which is
// the case on the local devnet; the call is otherwise ready for a testnet node.
func (s *Topup) CreateLightningInvoice(ctx context.Context, req LightningRequest) (*InvoiceResult, *APIError) {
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

	paymentHash := order.PaymentHash
	if paymentHash == "" {
		paymentHash = fiberInvoice.Invoice.Data.PaymentHash
	}
	return s.record(ctx, address, req.Amount, order.IncomingInvoice.Invoice, paymentHash, "lightning")
}

// record stores the minted invoice. A node that reports no payment hash cannot be
// polled, so that case is a node error rather than a silent zero-value row.
func (s *Topup) record(ctx context.Context, address string, amount float64, invoiceString, paymentHash, source string) (*InvoiceResult, *APIError) {
	if paymentHash == "" {
		return nil, newAPIError(http.StatusBadGateway, "NODE_ERROR", "node returned an invoice without a payment hash")
	}

	topup, err := s.topups.CreateTopup(ctx, repository.CreateTopupParams{
		CKBAddress:    address,
		Amount:        amount,
		Currency:      TopupCurrency,
		Source:        source,
		InvoiceString: invoiceString,
		PaymentHash:   paymentHash,
	})
	if err != nil {
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not store the top-up invoice")
	}

	return &InvoiceResult{
		TopupID:       topup.ID.String(),
		InvoiceString: topup.InvoiceString,
		PaymentHash:   topup.PaymentHash,
		Amount:        topup.Amount,
		Asset:         topup.Asset,
		Currency:      topup.Currency,
		Source:        topup.Source,
		Status:        string(topup.Status),
		CreatedAt:     topup.CreatedAt.UTC().Format(time.RFC3339),
	}, nil
}

// ListTopups returns the newest invoices for one wallet.
func (s *Topup) ListTopups(ctx context.Context, ckbAddress string) ([]TopupView, *APIError) {
	address := strings.TrimSpace(ckbAddress)
	if address == "" {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "ckb_address query param is required")
	}

	rows, err := s.topups.TopupsByCKBAddress(ctx, address, topupListLimit)
	if err != nil {
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not list top-ups")
	}

	views := make([]TopupView, 0, len(rows))
	for _, row := range rows {
		var paidAt *string
		if row.PaidAt != nil {
			v := row.PaidAt.UTC().Format(time.RFC3339)
			paidAt = &v
		}
		views = append(views, TopupView{
			TopupID:       row.ID.String(),
			Amount:        row.Amount,
			Asset:         row.Asset,
			Currency:      row.Currency,
			Source:        row.Source,
			InvoiceString: row.InvoiceString,
			PaymentHash:   row.PaymentHash,
			Status:        string(row.Status),
			PaidAt:        paidAt,
			CreatedAt:     row.CreatedAt.UTC().Format(time.RFC3339),
		})
	}
	return views, nil
}

// TopupStatus returns one invoice by payment hash, for clients that poll a single
// top-up instead of the whole list.
func (s *Topup) TopupStatus(ctx context.Context, paymentHash string) (*TopupView, *APIError) {
	hash := strings.TrimSpace(paymentHash)
	if hash == "" {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "payment_hash query param is required")
	}

	row, err := s.topups.ByPaymentHash(ctx, hash)
	if err != nil {
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not read the top-up")
	}
	if row == nil {
		return nil, newAPIError(http.StatusNotFound, "NOT_FOUND", "no top-up with that payment hash")
	}

	var paidAt *string
	if row.PaidAt != nil {
		v := row.PaidAt.UTC().Format(time.RFC3339)
		paidAt = &v
	}
	return &TopupView{
		TopupID:       row.ID.String(),
		Amount:        row.Amount,
		Asset:         row.Asset,
		Currency:      row.Currency,
		Source:        row.Source,
		InvoiceString: row.InvoiceString,
		PaymentHash:   row.PaymentHash,
		Status:        string(row.Status),
		PaidAt:        paidAt,
		CreatedAt:     row.CreatedAt.UTC().Format(time.RFC3339),
	}, nil
}
