package repository

import (
	"context"
	"fmt"

	"gorm.io/gorm"
)

// migrateLockID serialises schema migration between processes. Two API instances
// booting together, or two `go test` packages sharing one database, would
// otherwise race AutoMigrate and fail with
// `duplicate key value violates unique constraint "pg_type_typname_nsp_index"`.
const migrateLockID int64 = 0x466c69636b506179 // "FlickPay"

// MigrateDB creates or updates the schema for every FlickPay model under a
// Postgres advisory lock, so concurrent starters queue instead of colliding.
func MigrateDB(db *gorm.DB) error {
	ctx := context.Background()

	sqlDB, err := db.DB()
	if err != nil {
		return fmt.Errorf("migrate: %w", err)
	}

	// The lock belongs to a session, so hold one connection for both the lock and
	// the unlock. AutoMigrate itself keeps using the pool.
	conn, err := sqlDB.Conn(ctx)
	if err != nil {
		return fmt.Errorf("migrate conn: %w", err)
	}
	defer conn.Close()

	if _, err := conn.ExecContext(ctx, "SELECT pg_advisory_lock($1)", migrateLockID); err != nil {
		return fmt.Errorf("migrate lock: %w", err)
	}
	defer func() {
		_, _ = conn.ExecContext(context.WithoutCancel(ctx), "SELECT pg_advisory_unlock($1)", migrateLockID)
	}()

	if err := db.WithContext(ctx).AutoMigrate(
		&User{},
		&FlickCard{},
		&Transaction{},
		&Topup{},
		&PairedApp{},
	); err != nil {
		return fmt.Errorf("auto migrate: %w", err)
	}
	return nil
}
