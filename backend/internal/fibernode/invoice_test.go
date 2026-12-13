package fibernode_test

import (
	"encoding/json"
	"testing"

	"github.com/med4ka/flickpay/backend/internal/fibernode"
)

// realResponse is a captured parse_invoice reply from a live fnn node; it locks
// the nested {"result":{"invoice":...}} shape so a decode regression fails fast.
const realResponse = `{"jsonrpc":"2.0","id":2,"result":{"invoice":{"currency":"Fibd","amount":"0x2faf080","data":{"payment_hash":"0x01a8ebe2f3c0e71ec57afab170b45c71ea35ac8b74d6321e819066c3f3d9b2f6","attrs":[{"description":"shape-probe"},{"payee_public_key":"03838bae651855cf56daa5e424db4fcb4d448afaf11f97e8e9df8bd8196e0edba0"}]}}}}`

func TestInvoiceDecodesNestedNodePayload(t *testing.T) {
	var env struct {
		Result struct {
			Invoice fibernode.Invoice `json:"invoice"`
		} `json:"result"`
	}
	if err := json.Unmarshal([]byte(realResponse), &env); err != nil {
		t.Fatalf("decode: %v", err)
	}

	inv := env.Result.Invoice
	if inv.Currency != "Fibd" {
		t.Fatalf("currency = %q, want Fibd", inv.Currency)
	}
	if inv.Data.PaymentHash != "0x01a8ebe2f3c0e71ec57afab170b45c71ea35ac8b74d6321e819066c3f3d9b2f6" {
		t.Fatalf("payment_hash = %q", inv.Data.PaymentHash)
	}
	if got := inv.PayeePubkey(); got != "03838bae651855cf56daa5e424db4fcb4d448afaf11f97e8e9df8bd8196e0edba0" {
		t.Fatalf("payee = %q", got)
	}
	units, err := inv.Units()
	if err != nil {
		t.Fatalf("units: %v", err)
	}
	if units != 0.5 {
		t.Fatalf("units = %v, want 0.5", units)
	}
}
