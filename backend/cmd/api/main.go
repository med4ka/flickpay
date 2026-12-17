package main

import (
	"context"
	"log"
	"os/signal"
	"syscall"

	"github.com/gofiber/fiber/v3"

	"github.com/med4ka/flickpay/backend/internal/config"
	"github.com/med4ka/flickpay/backend/internal/fibernode"
	"github.com/med4ka/flickpay/backend/internal/handler"
	"github.com/med4ka/flickpay/backend/internal/repository"
	"github.com/med4ka/flickpay/backend/internal/router"
	"github.com/med4ka/flickpay/backend/internal/service"
)

func main() {
	// A local .env is optional; real environment variables win over it.
	if err := config.LoadDotEnv(".env"); err != nil {
		log.Fatalf("dotenv: %v", err)
	}

	cfg := config.Load()

	db, err := config.ConnectDatabase(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("database: %v", err)
	}
	sqlDB, err := db.DB()
	if err != nil {
		log.Fatalf("database handle: %v", err)
	}
	defer sqlDB.Close()

	if err := repository.MigrateDB(db); err != nil {
		log.Fatalf("migrate: %v", err)
	}
	log.Print("database ready, schema migrated")

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	node := fibernode.NewClient(cfg.FiberRPCURL, cfg.FiberRPCTimeout)
	cards := repository.NewCards(db)
	topups := repository.NewTopups(db)
	pairs := repository.NewPairs(db)

	// Paid top-up invoices become vault credit. The sweep runs until shutdown so
	// an invoice paid while the API was down is credited on the next boot; the
	// vault endpoint also settles its own wallet before reading.
	topupSync := service.NewTopupSync(node, topups)
	go topupSync.Run(ctx, cfg.TopupPollInterval)

	handlers := router.Handlers{
		Health:  handler.NewHealth(service.NewHealth(node)),
		Card:    handler.NewCard(service.NewCardService(cards, pairs)),
		Vault:   handler.NewVault(service.NewVaultService(cards, topups, topupSync)),
		Pair:    handler.NewPair(service.NewPairService(pairs, cards)),
		Channel: handler.NewChannel(service.NewChannelService(node)),
		Topup:   handler.NewTopup(service.NewTopup(node, topups)),
		Charge: handler.NewCharge(service.NewCharge(node, cards, service.ChargeOptions{
			SettleTimeout: cfg.ChargeSettleTimeout,
			PollInterval:  cfg.ChargePollInterval,
			DefaultAmount: cfg.ChargeDefaultAmount,
		})),
	}

	app := fiber.New(fiber.Config{AppName: "FlickPay API"})
	router.Register(app, handlers)

	log.Printf("flickpay api listening on %s (fiber node: %s)", cfg.Addr, cfg.FiberRPCURL)
	if err := app.Listen(cfg.Addr, fiber.ListenConfig{GracefulContext: ctx}); err != nil {
		log.Fatal(err)
	}
}
