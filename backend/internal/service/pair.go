package service

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/med4ka/flickpay/backend/internal/repository"
)

// pairListLimit caps the pairing history the dashboard renders.
const pairListLimit = 50

// PairService owns the dApp/app pairing lifecycle.
type PairService struct {
	pairs *repository.Pairs
	cards *repository.Cards
}

// NewPairService returns a pairing service.
func NewPairService(pairs *repository.Pairs, cards *repository.Cards) *PairService {
	return &PairService{pairs: pairs, cards: cards}
}

// PairRequest is the body of POST /api/connect/pair.
type PairRequest struct {
	CardID     string `json:"card_id"`
	PairingURI string `json:"pairing_uri"`
}

// PairView is one row of the Connected Apps list.
type PairView struct {
	PairingID string  `json:"pairing_id"`
	CardID    string  `json:"card_id"`
	CardLabel string  `json:"card_label"`
	Domain    string  `json:"domain"`
	Remaining float64 `json:"remaining_rusd"`
	Status    string  `json:"status"`
	CreatedAt string  `json:"created_at"`
}

// Pair binds a pairing URI to one card. The URI is only parsed for its host: no
// WebLN session is negotiated, and the card token remains the only credential
// that can move money.
func (s *PairService) Pair(ctx context.Context, req PairRequest) (*PairView, *APIError) {
	cardID, err := uuid.Parse(strings.TrimSpace(req.CardID))
	if err != nil {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "card_id must be a UUID")
	}

	domain, err := domainFromURI(req.PairingURI)
	if err != nil {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "pairing_uri must contain a host, e.g. https://app.example.xyz")
	}

	card, err := s.cards.ByID(ctx, cardID)
	if err != nil {
		if errors.Is(err, repository.ErrCardNotFound) {
			return nil, newAPIError(http.StatusNotFound, "NOT_FOUND", "card not found")
		}
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not read the card")
	}
	if card.Status != repository.CardStatusActive {
		return nil, newAPIError(http.StatusForbidden, "BLOCKED", "card status is "+string(card.Status))
	}

	pair, err := s.pairs.CreatePair(ctx, cardID, domain, strings.TrimSpace(req.PairingURI))
	if err != nil {
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not store the pairing")
	}

	return &PairView{
		PairingID: pair.ID.String(),
		CardID:    card.ID.String(),
		CardLabel: card.Label,
		Domain:    pair.Domain,
		Remaining: card.Remaining(),
		Status:    string(pair.Status),
		CreatedAt: pair.CreatedAt.UTC().Format(time.RFC3339),
	}, nil
}

// List returns every pairing for a wallet.
func (s *PairService) List(ctx context.Context, ckbAddress string) ([]PairView, *APIError) {
	address := strings.TrimSpace(ckbAddress)
	if address == "" {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "ckb_address query param is required")
	}

	rows, err := s.pairs.PairsByCKBAddress(ctx, address, pairListLimit)
	if err != nil {
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not list pairings")
	}

	views := make([]PairView, 0, len(rows))
	for _, row := range rows {
		views = append(views, PairView{
			PairingID: row.ID.String(),
			CardID:    row.CardID.String(),
			CardLabel: row.CardLabel,
			Domain:    row.Domain,
			Remaining: row.Remaining(),
			Status:    string(row.Status),
			CreatedAt: row.CreatedAt.UTC().Format(time.RFC3339),
		})
	}
	return views, nil
}

// Revoke marks a pairing REVOKED so the Connected Apps list stops claiming it.
func (s *PairService) Revoke(ctx context.Context, id string) (*PairView, *APIError) {
	pairID, err := uuid.Parse(strings.TrimSpace(id))
	if err != nil {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "pairing id must be a UUID")
	}

	pair, err := s.pairs.RevokePair(ctx, pairID)
	if err != nil {
		if errors.Is(err, repository.ErrPairNotFound) {
			return nil, newAPIError(http.StatusNotFound, "NOT_FOUND", "pairing not found")
		}
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not revoke the pairing")
	}

	view := &PairView{
		PairingID: pair.ID.String(),
		CardID:    pair.CardID.String(),
		Domain:    pair.Domain,
		Status:    string(pair.Status),
		CreatedAt: pair.CreatedAt.UTC().Format(time.RFC3339),
	}
	if card, err := s.cards.ByID(ctx, pair.CardID); err == nil {
		view.CardLabel = card.Label
		view.Remaining = card.Remaining()
	}
	return view, nil
}

// domainFromURI extracts the host from a pairing URI. A bare host is accepted and
// treated as https, because pasting "app.example.xyz" is the common case.
func domainFromURI(raw string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", errors.New("empty pairing uri")
	}
	if !strings.Contains(trimmed, "://") {
		trimmed = "https://" + trimmed
	}

	parsed, err := url.Parse(trimmed)
	if err != nil {
		return "", err
	}
	host := strings.ToLower(parsed.Hostname())
	if host == "" {
		return "", errors.New("pairing uri has no host")
	}
	return host, nil
}
