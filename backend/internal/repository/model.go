package repository

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AssetRUSD is the only settlement asset FlickPay cards are locked to (PRD 6.1).
const AssetRUSD = "RUSD"

// CardStatus is the lifecycle state of a Flick Card.
type CardStatus string

const (
	CardStatusActive  CardStatus = "ACTIVE"
	CardStatusBurned  CardStatus = "BURNED"
	CardStatusExpired CardStatus = "EXPIRED"
)

// TxDirection is the ledger row type.
type TxDirection string

const (
	DirectionCharge      TxDirection = "CHARGE"
	DirectionTopupLN     TxDirection = "TOPUP_LN"
	DirectionTopupCKB    TxDirection = "TOPUP_CKB"
	DirectionTopupRUSD   TxDirection = "TOPUP_RUSD"
	DirectionBurnReclaim TxDirection = "BURN_RECLAIM"
)

// TxStatus is the outcome of a ledger row.
type TxStatus string

const (
	TxStatusSettled TxStatus = "SETTLED"
	TxStatusBlocked TxStatus = "BLOCKED"
	TxStatusFailed  TxStatus = "FAILED"
)

// User is the vault owner, keyed by CKB address.
// Money columns are numeric(20,6) in Postgres; float64 is only the Go-side view.
// ponytail: float64 rounds; move to shopspring/decimal if RUSD needs exact cents.
type User struct {
	ID               uuid.UUID `gorm:"column:id;type:uuid;primaryKey"`
	CKBAddress       string    `gorm:"column:ckb_address;not null;uniqueIndex"`
	VaultRUSDBalance float64   `gorm:"column:vault_rusd_balance;type:numeric(20,6);not null;default:0"`
	CreatedAt        time.Time `gorm:"column:created_at;not null;autoCreateTime"`
}

// TableName pins the table name.
func (User) TableName() string { return "users" }

// BeforeCreate assigns a time-ordered id.
func (u *User) BeforeCreate(*gorm.DB) error { return ensureID(&u.ID) }

// FlickCard is a scoped spending card backed by a vault balance.
type FlickCard struct {
	ID                    uuid.UUID  `gorm:"column:id;type:uuid;primaryKey"`
	UserID                uuid.UUID  `gorm:"column:user_id;type:uuid;not null;index"`
	User                  *User      `gorm:"foreignKey:UserID;constraint:OnDelete:CASCADE"`
	Label                 string     `gorm:"column:label;not null"`
	Asset                 string     `gorm:"column:asset;not null;default:RUSD"`
	SpendCap              float64    `gorm:"column:spend_cap;type:numeric(20,6);not null"`
	SpentAmount           float64    `gorm:"column:spent_amount;type:numeric(20,6);not null;default:0"`
	ReservedAmount        float64    `gorm:"column:reserved_amount;type:numeric(20,6);not null;default:0"`
	LockedRecipientPubkey *string    `gorm:"column:locked_recipient_pubkey"`
	LockedDomain          *string    `gorm:"column:locked_domain"`
	Status                CardStatus `gorm:"column:status;not null;default:ACTIVE;check:status IN ('ACTIVE','BURNED','EXPIRED')"`
	// Nullable: burn revokes the token by setting this to NULL.
	APIKeyHash *string   `gorm:"column:api_key_hash;uniqueIndex"`
	ExpiresAt  time.Time `gorm:"column:expires_at;not null"`
	CreatedAt  time.Time `gorm:"column:created_at;not null;autoCreateTime"`
}

// TableName pins the table name.
func (FlickCard) TableName() string { return "flick_cards" }

// BeforeCreate assigns a time-ordered id.
func (c *FlickCard) BeforeCreate(*gorm.DB) error { return ensureID(&c.ID) }

// Transaction is one immutable ledger row for a card.
type Transaction struct {
	ID          uuid.UUID   `gorm:"column:id;type:uuid;primaryKey"`
	CardID      uuid.UUID   `gorm:"column:card_id;type:uuid;not null;index:idx_transactions_card_created,priority:1"`
	Card        *FlickCard  `gorm:"foreignKey:CardID;constraint:OnDelete:CASCADE"`
	Direction   TxDirection `gorm:"column:direction;not null;check:direction IN ('CHARGE','TOPUP_LN','TOPUP_CKB','TOPUP_RUSD','BURN_RECLAIM')"`
	Amount      float64     `gorm:"column:amount;type:numeric(20,6);not null"`
	Asset       string      `gorm:"column:asset;not null;default:RUSD"`
	Status      TxStatus    `gorm:"column:status;not null;check:status IN ('SETTLED','BLOCKED','FAILED')"`
	BlockReason *string     `gorm:"column:block_reason"`
	PaymentHash *string     `gorm:"column:payment_hash;index"`
	LatencyMs   *int        `gorm:"column:latency_ms"`
	CreatedAt   time.Time   `gorm:"column:created_at;not null;autoCreateTime;index:idx_transactions_card_created,priority:2"`
}

// TableName pins the table name.
func (Transaction) TableName() string { return "transactions" }

// BeforeCreate assigns a time-ordered id.
func (t *Transaction) BeforeCreate(*gorm.DB) error { return ensureID(&t.ID) }

// ensureID fills a zero UUID with a time-ordered v7 id, keeping index inserts local.
func ensureID(id *uuid.UUID) error {
	if *id != uuid.Nil {
		return nil
	}
	v, err := uuid.NewV7()
	if err != nil {
		return err
	}
	*id = v
	return nil
}
