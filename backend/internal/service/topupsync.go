package service

import (
	"context"
	"log"
	"time"

	"github.com/med4ka/flickpay/backend/internal/fibernode"
	"github.com/med4ka/flickpay/backend/internal/repository"
)

// topupBatch bounds how many open invoices one pass inspects, so a long backlog
// cannot turn a single tick into an unbounded burst of node calls.
const topupBatch = 50

// TopupSync turns a paid Fiber invoice into vault credit. The node owns the
// invoice, so `get_invoice` is the only status signal that cannot be spoofed by
// the client; the credit itself happens in the database, under a row lock.
type TopupSync struct {
	node   *fibernode.Client
	topups *repository.Topups
}

// NewTopupSync returns a sync bound to one node and one top-up table.
func NewTopupSync(node *fibernode.Client, topups *repository.Topups) *TopupSync {
	return &TopupSync{node: node, topups: topups}
}

// Run polls until ctx is cancelled. The first pass happens immediately so an
// invoice paid while the API was down is credited as soon as it starts.
func (s *TopupSync) Run(ctx context.Context, interval time.Duration) {
	if interval <= 0 {
		interval = 5 * time.Second
	}
	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for {
		if _, err := s.SyncOnce(ctx); err != nil {
			log.Printf("topup sync: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// SyncOnce walks every open invoice and returns how many vaults were credited.
func (s *TopupSync) SyncOnce(ctx context.Context) (int, error) {
	open, err := s.topups.OpenTopups(ctx, topupBatch)
	if err != nil {
		return 0, err
	}
	return s.settleAll(ctx, open), nil
}

// SyncAddress settles the open invoices of one wallet only. The dashboard calls
// this before it reads the vault, so a payment made a second ago is already in
// the balance instead of waiting for the next tick.
func (s *TopupSync) SyncAddress(ctx context.Context, ckbAddress string) (int, error) {
	open, err := s.topups.OpenTopupsByCKBAddress(ctx, ckbAddress, topupBatch)
	if err != nil {
		return 0, err
	}
	return s.settleAll(ctx, open), nil
}

// settleAll inspects each invoice and applies the status the node reports.
func (s *TopupSync) settleAll(ctx context.Context, open []repository.Topup) int {
	credited := 0
	for _, topup := range open {
		if ctx.Err() != nil {
			return credited
		}

		state, rpcErr, callErr := s.node.GetInvoice(ctx, topup.PaymentHash)
		if callErr != nil {
			log.Printf("topup sync: %s: node unreachable: %v", topup.ID, callErr)
			continue
		}
		if rpcErr != nil {
			// "invoice not found" means the node no longer knows this hash; a
			// restarted devnet loses invoices, so leave the row OPEN rather than
			// inventing a terminal state.
			continue
		}

		switch state.Status {
		case fibernode.InvoicePaid:
			done, err := s.topups.Settle(ctx, topup.ID)
			if err != nil {
				log.Printf("topup sync: %s: credit failed: %v", topup.ID, err)
				continue
			}
			if done {
				credited++
				log.Printf("topup sync: %s credited %.6f %s", topup.ID, topup.Amount, topup.Asset)
			}

		case fibernode.InvoiceExpired:
			if err := s.topups.MarkTopupStatus(ctx, topup.ID, repository.TopupStatusExpired); err != nil {
				log.Printf("topup sync: %s: mark expired: %v", topup.ID, err)
			}

		case fibernode.InvoiceCancelled:
			if err := s.topups.MarkTopupStatus(ctx, topup.ID, repository.TopupStatusCancelled); err != nil {
				log.Printf("topup sync: %s: mark cancelled: %v", topup.ID, err)
			}
		}
	}
	return credited
}
