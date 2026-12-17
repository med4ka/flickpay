package repository

import (
	"fmt"

	"gorm.io/gorm"
)

// MigrateDB creates or updates the schema for every FlickPay model.
func MigrateDB(db *gorm.DB) error {
	if err := db.AutoMigrate(&User{}, &FlickCard{}, &Transaction{}, &Topup{}, &PairedApp{}); err != nil {
		return fmt.Errorf("auto migrate: %w", err)
	}
	return nil
}
