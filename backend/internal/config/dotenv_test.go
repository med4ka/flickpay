package config_test

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/med4ka/flickpay/backend/internal/config"
)

// writeEnv writes a .env fixture into a temp dir and returns its path.
func writeEnv(t *testing.T, body string) string {
	t.Helper()

	path := filepath.Join(t.TempDir(), ".env")
	if err := os.WriteFile(path, []byte(body), 0o600); err != nil {
		t.Fatalf("write fixture: %v", err)
	}
	return path
}

// unsetEnv clears a variable for the duration of the test and restores it after.
func unsetEnv(t *testing.T, keys ...string) {
	t.Helper()

	for _, key := range keys {
		old, had := os.LookupEnv(key)
		if err := os.Unsetenv(key); err != nil {
			t.Fatalf("unset %s: %v", key, err)
		}
		t.Cleanup(func() {
			if had {
				_ = os.Setenv(key, old)
				return
			}
			_ = os.Unsetenv(key)
		})
	}
}

func TestLoadDotEnvReadsValues(t *testing.T) {
	path := writeEnv(t, `
# full-line comment
PORT=8099
export FIBER_RPC_URL="http://127.0.0.1:8300"
CHARGE_SETTLE_TIMEOUT=8s # inline note
QUOTED_WITH_COMMENT="value # not a comment" # real comment
BARE_HASH=http://127.0.0.1:8300/rpc#frag

EMPTY=
`)
	unsetEnv(t, "PORT", "FIBER_RPC_URL", "CHARGE_SETTLE_TIMEOUT", "EMPTY", "QUOTED_WITH_COMMENT", "BARE_HASH")

	if err := config.LoadDotEnv(path); err != nil {
		t.Fatalf("LoadDotEnv: %v", err)
	}

	cases := map[string]string{
		"PORT":                  "8099",
		"FIBER_RPC_URL":         "http://127.0.0.1:8300",
		"CHARGE_SETTLE_TIMEOUT": "8s",
		"QUOTED_WITH_COMMENT":   "value # not a comment",
		"BARE_HASH":             "http://127.0.0.1:8300/rpc#frag",
		"EMPTY":                 "",
	}
	for key, want := range cases {
		if got := os.Getenv(key); got != want {
			t.Errorf("%s = %q, want %q", key, got, want)
		}
	}
}

func TestLoadDotEnvKeepsExistingEnvironment(t *testing.T) {
	path := writeEnv(t, "PORT=8099\n")
	t.Setenv("PORT", "9999")

	if err := config.LoadDotEnv(path); err != nil {
		t.Fatalf("LoadDotEnv: %v", err)
	}
	if got := os.Getenv("PORT"); got != "9999" {
		t.Fatalf("PORT = %q, want the pre-set 9999", got)
	}
}

func TestLoadDotEnvIgnoresMissingFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "absent.env")
	if err := config.LoadDotEnv(path); err != nil {
		t.Fatalf("missing file must not fail: %v", err)
	}
}

func TestLoadDotEnvSkipsMalformedLines(t *testing.T) {
	path := writeEnv(t, "no-assignment-here\n=novalue\nGOOD=1\n")
	unsetEnv(t, "GOOD")

	if err := config.LoadDotEnv(path); err != nil {
		t.Fatalf("LoadDotEnv: %v", err)
	}
	if got := os.Getenv("GOOD"); got != "1" {
		t.Fatalf("GOOD = %q, want 1", got)
	}
}

func TestLoadDotEnvToleratesUTF8BOM(t *testing.T) {
	path := writeEnv(t, "\ufeffPORT=8099\n")
	unsetEnv(t, "PORT")

	if err := config.LoadDotEnv(path); err != nil {
		t.Fatalf("LoadDotEnv: %v", err)
	}
	if got := os.Getenv("PORT"); got != "8099" {
		t.Fatalf("PORT = %q, want 8099 even with a BOM", got)
	}
}
