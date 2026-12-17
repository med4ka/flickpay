// Package config loads runtime settings from the environment.
package config

import (
	"log"
	"os"
	"strconv"
	"time"
)

// Config is everything the process needs at startup. Every field has an
// environment variable with a working local default.
type Config struct {
	Addr            string
	FiberRPCURL     string
	FiberRPCTimeout time.Duration
	DatabaseURL     string

	// ChargeSettleTimeout bounds how long /api/v1/charge waits for the Fiber
	// payment to leave Created/Inflight. send_payment itself returns "Created",
	// so settlement is confirmed by polling get_payment.
	ChargeSettleTimeout time.Duration
	ChargePollInterval  time.Duration
	// ChargeDefaultAmount is used only for invoices that do not carry an amount.
	ChargeDefaultAmount float64
	// TopupPollInterval is how often paid top-up invoices are swept into vault
	// credit. Fiber has no push for the invoice store on a devnet, so the invoice
	// status is polled.
	TopupPollInterval time.Duration
}

// Load reads the environment into a Config.
func Load() Config {
	return Config{
		Addr:                ":" + env("PORT", "8080"),
		FiberRPCURL:         env("FIBER_RPC_URL", "http://127.0.0.1:8300"),
		FiberRPCTimeout:     envDuration("FIBER_RPC_TIMEOUT", 5*time.Second),
		DatabaseURL:         env("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/flickpay?sslmode=disable"),
		ChargeSettleTimeout: envDuration("CHARGE_SETTLE_TIMEOUT", 8*time.Second),
		ChargePollInterval:  envDuration("CHARGE_POLL_INTERVAL", 200*time.Millisecond),
		ChargeDefaultAmount: envFloat("CHARGE_DEFAULT_AMOUNT", 1),
		TopupPollInterval:   envDuration("TOPUP_POLL_INTERVAL", 5*time.Second),
	}
}

// env returns the variable if set, otherwise the fallback.
func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// envDuration parses a duration variable, falling back on bad input instead of
// crashing the process over a typo in .env.
func envDuration(key string, fallback time.Duration) time.Duration {
	raw := os.Getenv(key)
	if raw == "" {
		return fallback
	}
	v, err := time.ParseDuration(raw)
	if err != nil {
		log.Printf("config: %s=%q invalid (%v), using %s", key, raw, err, fallback)
		return fallback
	}
	return v
}

// envFloat parses a float variable, falling back on bad input.
func envFloat(key string, fallback float64) float64 {
	raw := os.Getenv(key)
	if raw == "" {
		return fallback
	}
	v, err := strconv.ParseFloat(raw, 64)
	if err != nil {
		log.Printf("config: %s=%q invalid (%v), using %v", key, raw, err, fallback)
		return fallback
	}
	return v
}
