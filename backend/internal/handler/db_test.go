package handler_test

import (
	"os"
	"testing"

	"gorm.io/gorm"

	"github.com/med4ka/flickpay/backend/internal/config"
	"github.com/med4ka/flickpay/backend/internal/repository"
)

// testDB opens the database named by TEST_DATABASE_URL and skips when it is not
// set, so handler tests that only need validation still run anywhere.
func testDB(t *testing.T) *gorm.DB {
	t.Helper()

	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set TEST_DATABASE_URL to run handler tests that need a store")
	}

	db, err := config.ConnectDatabase(dsn)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})
	if err := repository.MigrateDB(db); err != nil {
		t.Fatalf("migrate: %v", err)
	}
	return db
}
