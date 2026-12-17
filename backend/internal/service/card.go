package service

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/med4ka/flickpay/backend/internal/repository"
)

// CardService owns card lifecycle: mint, burn, list.
type CardService struct {
	cards *repository.Cards
	pairs *repository.Pairs
}

// NewCardService returns a card service over the given store. pairs may be nil
// in tests that do not exercise burn revocation.
func NewCardService(cards *repository.Cards, pairs *repository.Pairs) *CardService {
	return &CardService{cards: cards, pairs: pairs}
}

// CreateCardRequest is the body of POST /api/cards.
type CreateCardRequest struct {
	CKBAddress    string  `json:"ckb_address"`
	Label         string  `json:"label"`
	SpendCap      float64 `json:"spend_cap"`
	ExpiresInHour float64 `json:"expires_in_hours"`
}

// CreatedCard is the only response that ever carries the plaintext token.
type CreatedCard struct {
	CardID string `json:"card_id"`
	APIKey string `json:"api_key"`
}

// BurnedCard is the body of POST /api/cards/:id/burn.
type BurnedCard struct {
	Status          string  `json:"status"`
	ReclaimedAmount float64 `json:"reclaimed_amount"`
}

// CardView is a card row without the secret hash, plus derived headroom.
type CardView struct {
	CardID         string  `json:"card_id"`
	Label          string  `json:"label"`
	Asset          string  `json:"asset"`
	Status         string  `json:"status"`
	SpendCap       float64 `json:"spend_cap"`
	SpentAmount    float64 `json:"spent_amount"`
	ReservedAmount float64 `json:"reserved_amount"`
	Remaining      float64 `json:"remaining"`
	ExpiresAt      string  `json:"expires_at"`
	CreatedAt      string  `json:"created_at"`
}

// GenerateAPIKey returns a fresh flk_live_ token. 32 random bytes is 256 bits,
// which is the only entropy the token has.
func GenerateAPIKey() (string, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return APIKeyPrefix + hex.EncodeToString(buf), nil
}

// CreateCard mints a card; the token is hashed before it touches the DB.
func (s *CardService) CreateCard(ctx context.Context, req CreateCardRequest) (*CreatedCard, *APIError) {
	req.CKBAddress = strings.TrimSpace(req.CKBAddress)
	if req.CKBAddress == "" {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "ckb_address is required")
	}
	if req.SpendCap <= 0 {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "spend_cap must be greater than 0")
	}
	if req.ExpiresInHour <= 0 {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "expires_in_hours must be greater than 0")
	}
	if strings.TrimSpace(req.Label) == "" {
		req.Label = "card"
	}

	token, err := GenerateAPIKey()
	if err != nil {
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not generate API key")
	}

	card, err := s.cards.CreateCard(ctx, repository.CreateCardParams{
		CKBAddress: req.CKBAddress,
		Label:      req.Label,
		SpendCap:   req.SpendCap,
		ExpiresAt:  time.Now().Add(time.Duration(req.ExpiresInHour * float64(time.Hour))),
		APIKeyHash: HashAPIKey(token),
	})
	switch {
	case errors.Is(err, repository.ErrInvalidAmount):
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "spend_cap must be greater than 0")
	case err != nil:
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not create card")
	}

	return &CreatedCard{CardID: card.ID.String(), APIKey: token}, nil
}

// BurnCard revokes the token and reclaims the unused limit.
func (s *CardService) BurnCard(ctx context.Context, id string) (*BurnedCard, *APIError) {
	cardID, err := uuid.Parse(id)
	if err != nil {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "card id must be a UUID")
	}

	result, err := s.cards.BurnCard(ctx, cardID)
	switch {
	case errors.Is(err, repository.ErrCardNotFound):
		return nil, newAPIError(http.StatusNotFound, "NOT_FOUND", "card not found")
	case errors.Is(err, repository.ErrCardAlreadyBurned):
		return nil, newAPIError(http.StatusBadRequest, "ALREADY_BURNED", "card is already burned")
	case err != nil:
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not burn card")
	}

	// A burned card must not leave a dApp session marked CONNECTED.
	if s.pairs != nil {
		_ = s.pairs.RevokePairsByCard(ctx, cardID)
	}

	return &BurnedCard{Status: string(result.Card.Status), ReclaimedAmount: result.Reclaimed}, nil
}

// ListCards returns every card owned by a CKB address.
func (s *CardService) ListCards(ctx context.Context, ckbAddress string) ([]CardView, *APIError) {
	if strings.TrimSpace(ckbAddress) == "" {
		return nil, newAPIError(http.StatusBadRequest, "INVALID_REQUEST", "ckb_address query param is required")
	}

	cards, err := s.cards.ListByCKBAddress(ctx, ckbAddress)
	if err != nil {
		return nil, newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "could not list cards")
	}

	views := make([]CardView, 0, len(cards))
	for _, card := range cards {
		remaining := card.Remaining()
		if card.Status != repository.CardStatusActive || time.Now().After(card.ExpiresAt) {
			remaining = 0 // a burned/expired card has no usable limit left
		}
		views = append(views, CardView{
			CardID:         card.ID.String(),
			Label:          card.Label,
			Asset:          card.Asset,
			Status:         string(card.Status),
			SpendCap:       card.SpendCap,
			SpentAmount:    card.SpentAmount,
			ReservedAmount: card.ReservedAmount,
			Remaining:      remaining,
			ExpiresAt:      card.ExpiresAt.UTC().Format(time.RFC3339),
			CreatedAt:      card.CreatedAt.UTC().Format(time.RFC3339),
		})
	}
	return views, nil
}
