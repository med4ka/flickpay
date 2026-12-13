// Package config loads runtime settings from the environment.
package config

import (
	"bufio"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"os"
	"strings"
)

const (
	// envAssign is the "=" separating a KEY from its value in a .env line.
	envAssign = "="
	// envQuote strips optional surrounding quotes from a value.
	envQuote = `"'`
	// envQuotedMinLen is the shortest value that can carry a pair of quotes.
	envQuotedMinLen = 2
	// envComment marks a full-line comment.
	envComment = "#"
	// envLineComment marks a trailing comment after whitespace, which also lets
	// an inline "# ..." note follow a value the way .env files usually do.
	envLineComment = " #"
	// utf8BOM is what Windows editors prepend to a UTF-8 file.
	utf8BOM = "\ufeff"
)

// LoadDotEnv reads a .env file into the process environment so `cp .env.example
// .env` is enough to configure a local run. Variables already present in the
// environment win, which keeps container and CI settings authoritative.
//
// A missing file is not an error: every setting has a default. Only an
// unreadable file or a malformed line is reported.
func LoadDotEnv(path string) error {
	file, err := os.Open(path)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			return nil
		}
		return fmt.Errorf("open %s: %w", path, err)
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	lineNo := 0
	for scanner.Scan() {
		lineNo++
		key, value, ok := parseEnvLine(scanner.Text())
		if !ok {
			continue
		}
		if _, set := os.LookupEnv(key); set {
			continue
		}
		if err := os.Setenv(key, value); err != nil {
			return fmt.Errorf("%s:%d: set %s: %w", path, lineNo, key, err)
		}
	}
	if err := scanner.Err(); err != nil {
		return fmt.Errorf("read %s: %w", path, err)
	}
	return nil
}

// parseEnvLine splits one line into a key and a value. It reports false for
// blank lines, comments, and anything without a KEY= prefix.
func parseEnvLine(line string) (string, string, bool) {
	// Windows editors may save the file with a UTF-8 BOM, which would otherwise
	// end up inside the first key name.
	line = strings.TrimPrefix(line, utf8BOM)
	line = strings.TrimSpace(line)
	if line == "" || strings.HasPrefix(line, envComment) {
		return "", "", false
	}

	key, value, found := strings.Cut(line, envAssign)
	if !found {
		log.Printf("config: ignoring .env line without %q: %q", envAssign, line)
		return "", "", false
	}

	key = strings.TrimSpace(strings.TrimPrefix(key, "export "))
	if key == "" {
		return "", "", false
	}
	return key, cleanEnvValue(value), true
}

// cleanEnvValue trims whitespace, drops an inline comment, and removes one pair
// of matching quotes. A quoted value ends at its closing quote, so a comment may
// follow the quote and a "#" inside the quotes stays part of the value.
func cleanEnvValue(value string) string {
	value = strings.TrimSpace(value)
	if len(value) >= envQuotedMinLen && strings.ContainsRune(envQuote, rune(value[0])) {
		if end := strings.IndexByte(value[1:], value[0]); end >= 0 {
			return value[1 : 1+end]
		}
	}
	if idx := strings.Index(value, envLineComment); idx >= 0 {
		value = strings.TrimSpace(value[:idx])
	}
	return value
}
