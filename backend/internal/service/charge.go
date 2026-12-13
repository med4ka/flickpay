package service

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/med4ka/flickpay/backend/internal/fibernode"
	"github.com/med4ka/flickpay/backend/internal/repository"
)

// APIKeyPrefix marks a scoped Flick Card token (PRD 5.2).
const APIKeyPrefix = "flk_live_"

const (
	// StatusSettled is returned once the Fiber payment reached Success.
	StatusSettled = "SETTLED"
	// StatusPending means the payment is still in flight; funds stay reserved.
	StatusPending = "PENDING"
)

// ChargeOptions tunes how long the policy engine waits for a payment to settle.
type ChargeOptions struct {
	SettleTimeout time.Duration
	PollInterval  time.Duration
	DefaultAmount float64
}

// Charge is the policy engine: token -> card -> invoice -> cap -> payment.
type Charge struct {
	node  *fibernode.Client
	cards *repository.Cards
	opts  ChargeOptions
}

// NewCharge returns a policy engine over one node and one card store.
func NewCharge(node *fibernode.Client, cards *repository.Cards, opts ChargeOptions) *Charge {
	return &Charge{node: node, cards: cards, opts: opts}
}

// ChargeResult is the success body of POST /api/v1/charge.
type ChargeResult struct {
	Status      string `json:"status"`
	PaymentHash string `json:"payment_hash"`
	LatencyMs   int    `json:"latency_ms"`
}

// HashAPIKey is the only representation of a bearer token FlickPay ever stores.
func HashAPIKey(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

// Charge enforces every policy gate in PRD 6.2 and settles the Fiber payment.
func (s *Charge) Charge(ctx context.Context, token, invoice string) (*ChargeResult, error) {
	if !strings.HasPrefix(token, APIKeyPrefix) {
		return nil, newAPIError(http.StatusUnauthorized, "UNAUTHORIZED", "API key must start with "+APIKeyPrefix)
	}

	card, err := s.cards.ByAPIKeyHash(ctx, HashAPIKey(token))
	switch {
	case errors.Is(err, repository.ErrCardNotFound):
		return nil, newAPIError(http.StatusUnauthorized, "UNAUTHORIZED", "unknown API key")
	case err != nil:
		return nil, err
	}

	if card.Status != repository.CardStatusActive {
		return nil, newAPIError(http.StatusForbidden, "BLOCKED",
			"card status is "+string(card.Status))
	}
	if !card.ExpiresAt.IsZero() && time.Now().After(card.ExpiresAt) {
		return nil, newAPIError(http.StatusForbidden, "BLOCKED", "card expired")
	}
	if card.Asset != repository.AssetRUSD {
		return nil, newAPIError(http.StatusForbidden, "BLOCKED", "card asset is "+card.Asset+" (only RUSD is spendable)")
	}

	parsed, apiErr := s.parseInvoice(ctx, invoice)
	if apiErr != nil {
		return nil, apiErr
	}
	if card.LockedRecipientPubkey != nil && *card.LockedRecipientPubkey != "" &&
		parsed.payeePubkey != *card.LockedRecipientPubkey {
		s.block(ctx, card, parsed.amount, "payee_pubkey mismatch")
		return nil, newAPIError(http.StatusForbidden, "BLOCKED", "invoice payee does not match the card's locked recipient")
	}

	// Replaying an invoice this card already paid must not move money again.
	if parsed.paymentHash != "" {
		done, err := s.cards.SettledCharge(ctx, card.ID, parsed.paymentHash)
		if err != nil {
			return nil, err
		}
		if done != nil {
			latency := 0
			if done.LatencyMs != nil {
				latency = *done.LatencyMs
			}
			return &ChargeResult{Status: StatusSettled, PaymentHash: parsed.paymentHash, LatencyMs: latency}, nil
		}
	}

	// The reservation is committed before any money moves, so the cap holds even
	// if the node call hangs or the process dies mid-payment.
	if _, err := s.cards.Reserve(ctx, card.ID, parsed.amount); err != nil {
		switch {
		case errors.Is(err, repository.ErrCapExceeded):
			s.block(ctx, card, parsed.amount, "spend_cap exceeded")
			return nil, newAPIError(http.StatusForbidden, "EXCEEDS_CAP",
				"charge would exceed the card spend cap")
		case errors.Is(err, repository.ErrCardBlocked):
			return nil, newAPIError(http.StatusForbidden, "BLOCKED", "card is no longer active")
		case errors.Is(err, repository.ErrCardNotFound):
			return nil, newAPIError(http.StatusUnauthorized, "UNAUTHORIZED", "unknown API key")
		}
		return nil, err
	}

	return s.pay(ctx, card, parsed)
}

// pay sends the invoice and settles or releases the reservation.
func (s *Charge) pay(ctx context.Context, card *repository.FlickCard, parsed *parsedInvoice) (*ChargeResult, error) {
	started := time.Now()

	payment, rpcErr, err := s.node.SendPayment(ctx, parsed.raw)
	if err != nil {
		reason := "send_payment transport error: " + err.Error()
		s.release(card, parsed, reason, nil)
		return nil, newAPIError(http.StatusBadGateway, "NODE_UNREACHABLE", reason)
	}
	if rpcErr != nil {
		// The node rejects a retry of a payment it already settled, so its own
		// record outranks the error string: settle instead of unwinding.
		if parsed.paymentHash != "" {
			if recorded, rpcErr2, err2 := s.node.GetPayment(ctx, parsed.paymentHash); err2 == nil && rpcErr2 == nil {
				if recorded.Status == fibernode.PaymentSuccess {
					latency := int(time.Since(started).Milliseconds())
					if err := s.cards.Settle(detach(ctx), card.ID, parsed.amount, card.Asset, parsed.paymentHash, latency); err != nil {
						return nil, err
					}
					return &ChargeResult{Status: StatusSettled, PaymentHash: parsed.paymentHash, LatencyMs: latency}, nil
				}
			}
		}
		reason := "send_payment rejected: " + rpcErr.Message
		s.release(card, parsed, reason, nil)
		return nil, newAPIError(http.StatusBadGateway, "PAYMENT_FAILED", rpcErr.Message)
	}

	paymentHash := payment.PaymentHash
	if paymentHash == "" {
		paymentHash = parsed.paymentHash
	}

	// send_payment answers Created, so Success/Failed has to be awaited.
	status, failedError := payment.Status, ""
	if status != fibernode.PaymentSuccess && status != fibernode.PaymentFailed {
		status, failedError = s.awaitSettlement(ctx, paymentHash)
	}
	latency := int(time.Since(started).Milliseconds())

	switch status {
	case fibernode.PaymentSuccess:
		if err := s.cards.Settle(detach(ctx), card.ID, parsed.amount, card.Asset, paymentHash, latency); err != nil {
			return nil, err
		}
		return &ChargeResult{Status: StatusSettled, PaymentHash: paymentHash, LatencyMs: latency}, nil

	case fibernode.PaymentFailed:
		s.release(card, parsed, "payment failed: "+failedError, &paymentHash)
		msg := "Fiber payment failed"
		if failedError != "" {
			msg += ": " + failedError
		}
		return nil, newAPIError(http.StatusBadGateway, "PAYMENT_FAILED", msg)

	default:
		// Still inflight when the budget ran out: keep the reservation, because the
		// TLC may settle after we stop watching. Releasing would break the cap.
		return &ChargeResult{Status: StatusPending, PaymentHash: paymentHash, LatencyMs: latency}, nil
	}
}

// awaitSettlement polls get_payment until it reaches Success/Failed or the
// settlement budget expires.
func (s *Charge) awaitSettlement(ctx context.Context, paymentHash string) (string, string) {
	deadline := time.Now().Add(s.opts.SettleTimeout)
	for {
		payment, rpcErr, err := s.node.GetPayment(ctx, paymentHash)
		if err == nil && rpcErr == nil {
			if payment.Status == fibernode.PaymentSuccess || payment.Status == fibernode.PaymentFailed {
				failed := ""
				if payment.FailedError != nil {
					failed = *payment.FailedError
				}
				return payment.Status, failed
			}
		}
		if time.Now().After(deadline) {
			return fibernode.PaymentInflight, ""
		}
		select {
		case <-ctx.Done():
			return fibernode.PaymentInflight, ""
		case <-time.After(s.opts.PollInterval):
		}
	}
}

// parsedInvoice is what the policy engine needs from the node before reserving.
type parsedInvoice struct {
	raw         string
	amount      float64
	paymentHash string
	payeePubkey string
}

// parseInvoice asks the real node what the invoice is worth, so the amount can
// never be spoofed by the client. An invoice without an amount falls back to the
// configured default.
func (s *Charge) parseInvoice(ctx context.Context, raw string) (*parsedInvoice, *APIError) {
	if strings.TrimSpace(raw) == "" {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_INVOICE", "invoice is required")
	}

	inv, rpcErr, err := s.node.ParseInvoice(ctx, raw)
	if err != nil {
		return nil, newAPIError(http.StatusBadGateway, "NODE_UNREACHABLE", err.Error())
	}
	if rpcErr != nil {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_INVOICE", rpcErr.Message)
	}

	amount := s.opts.DefaultAmount
	if inv.Amount != "" && inv.Amount != "0x0" {
		units, err := inv.Units()
		if err != nil {
			return nil, newAPIError(http.StatusBadRequest, "INVALID_INVOICE", err.Error())
		}
		amount = units
	}

	return &parsedInvoice{
		raw:         raw,
		amount:      amount,
		paymentHash: inv.Data.PaymentHash,
		payeePubkey: inv.PayeePubkey(),
	}, nil
}

// release unwinds a reservation. It runs detached so a client hangup cannot
// leave the cap blocked with money already returned.
func (s *Charge) release(card *repository.FlickCard, parsed *parsedInvoice, reason string, paymentHash *string) {
	hash := paymentHash
	if hash == nil && parsed.paymentHash != "" {
		hash = &parsed.paymentHash
	}
	_ = s.cards.Release(detach(context.Background()), card.ID, parsed.amount, card.Asset, reason, hash, nil)
}

// block records a rejected attempt for the dashboard.
func (s *Charge) block(ctx context.Context, card *repository.FlickCard, amount float64, reason string) {
	_ = s.cards.RecordBlocked(detach(ctx), card.ID, amount, card.Asset, reason)
}

// detach drops cancellation so ledger writes finish even after a client hangup.
func detach(ctx context.Context) context.Context {
	return context.WithoutCancel(ctx)
}
