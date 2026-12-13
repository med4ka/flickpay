package handler

import (
	"errors"
	"log"
	"net/http"
	"strings"

	"github.com/gofiber/fiber/v3"

	"github.com/med4ka/flickpay/backend/internal/service"
)

// Charge serves the spend endpoint.
type Charge struct {
	charge *service.Charge
}

// NewCharge returns a charge handler.
func NewCharge(charge *service.Charge) *Charge {
	return &Charge{charge: charge}
}

type chargeRequest struct {
	Invoice string `json:"invoice"`
}

// Create runs the policy engine: Bearer token in, one settled Fiber payment out.
func (h *Charge) Create(c fiber.Ctx) error {
	token, ok := bearerToken(c.Get(fiber.HeaderAuthorization))
	if !ok {
		return apiError(c, http.StatusUnauthorized, "UNAUTHORIZED",
			"Authorization: Bearer flk_live_... is required")
	}

	var req chargeRequest
	if err := c.Bind().Body(&req); err != nil {
		return apiError(c, http.StatusBadRequest, "INVALID_REQUEST",
			`body must be {"invoice":"fibt1..."}`)
	}

	res, err := h.charge.Charge(c.Context(), token, req.Invoice)
	if err != nil {
		var apiErr *service.APIError
		if errors.As(err, &apiErr) {
			return apiError(c, apiErr.Status, apiErr.Code, apiErr.Message)
		}
		log.Printf("charge: %v", err)
		return apiError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "charge could not be processed")
	}

	status := http.StatusOK
	if res.Status == service.StatusPending {
		status = http.StatusAccepted
	}
	return c.Status(status).JSON(res)
}

// bearerToken extracts the token from an "Authorization: Bearer ..." header.
func bearerToken(header string) (string, bool) {
	token, ok := strings.CutPrefix(header, "Bearer ")
	if !ok {
		return "", false
	}
	token = strings.TrimSpace(token)
	return token, token != ""
}

// apiError writes the public error envelope {"error":{"code":...,"message":...}}.
func apiError(c fiber.Ctx, status int, code, message string) error {
	return c.Status(status).JSON(fiber.Map{
		"error": fiber.Map{"code": code, "message": message},
	})
}
