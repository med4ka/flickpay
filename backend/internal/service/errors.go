package service

import "fmt"

// APIError is a policy or upstream failure that maps 1:1 onto the public JSON
// error contract {"error":{"code":...,"message":...}}.
type APIError struct {
	Status  int
	Code    string
	Message string
}

func (e *APIError) Error() string {
	return fmt.Sprintf("%s (%d): %s", e.Code, e.Status, e.Message)
}

func newAPIError(status int, code, message string) *APIError {
	return &APIError{Status: status, Code: code, Message: message}
}
