// Package config loads runtime configuration from environment variables.
//
// Everything the app needs to run comes from the environment (12-factor style).
// In Docker these are set by docker-compose; locally they come from your shell
// or a .env you source. We never read secrets from committed files.
package config

import (
	"fmt"
	"os"
	"strings"
	"time"
)

// Config holds all runtime settings. Fields are exported (capitalized) so other
// packages can read them.
type Config struct {
	HTTPAddr    string // address the HTTP server listens on, e.g. ":8080"
	DatabaseURL string // Postgres connection string
	Env         string // "development", "production", etc.

	// Auth. JWTSecret signs access/refresh tokens and must be set in every
	// environment (never commit a real value — see deploy/.env.example).
	JWTSecret       string
	JWTIssuer       string
	AccessTokenTTL  time.Duration
	RefreshTokenTTL time.Duration

	// Optional first-run bootstrap of a system_admin account. When both are set,
	// the API ensures a system_admin with this email exists on startup (idempotent).
	// Leave unset in environments where the admin already exists. Never commit a
	// real password — set it locally/in deployment secrets.
	BootstrapAdminEmail    string
	BootstrapAdminPassword string

	// Public base URL of the web app, used to build links in emails
	// (verification, password reset, "review the request").
	AppBaseURL string

	// Browser origins allowed to call the API cross-origin (comma-separated in
	// CORS_ALLOWED_ORIGINS). Needed when the web app is served from a different
	// origin than the API (e.g. the two Render services). Empty = no CORS headers,
	// which is correct for local dev where the Vite proxy makes it same-origin.
	CORSAllowedOrigins []string

	// Transactional email (Brevo SMTP in production). When unset, the app uses a
	// log-only mailer so it runs without credentials.
	SMTPHost      string
	SMTPPort      string
	SMTPUsername  string
	SMTPPassword  string
	EmailFromAddr string
	EmailFromName string

	// Google OAuth (optional). When all three are set, "Continue with Google" is
	// offered. RedirectURL must match the backend callback registered in Google.
	GoogleOAuthClientID     string
	GoogleOAuthClientSecret string
	GoogleOAuthRedirectURL  string
}

// Load reads configuration from the environment and validates required values.
func Load() (Config, error) {
	cfg := Config{
		HTTPAddr:    getEnv("HTTP_ADDR", ":8080"),
		DatabaseURL: os.Getenv("DATABASE_URL"),
		Env:         getEnv("APP_ENV", "development"),

		JWTSecret:       os.Getenv("JWT_SECRET"),
		JWTIssuer:       getEnv("JWT_ISSUER", "blood-donation-api"),
		AccessTokenTTL:  getEnvDuration("ACCESS_TOKEN_TTL", 15*time.Minute),
		RefreshTokenTTL: getEnvDuration("REFRESH_TOKEN_TTL", 720*time.Hour), // 30 days

		BootstrapAdminEmail:    os.Getenv("BOOTSTRAP_ADMIN_EMAIL"),
		BootstrapAdminPassword: os.Getenv("BOOTSTRAP_ADMIN_PASSWORD"),

		AppBaseURL: getEnv("APP_BASE_URL", "http://localhost:5173"),

		CORSAllowedOrigins: splitAndTrim(os.Getenv("CORS_ALLOWED_ORIGINS")),

		SMTPHost:      os.Getenv("SMTP_HOST"),
		SMTPPort:      getEnv("SMTP_PORT", "587"),
		SMTPUsername:  os.Getenv("SMTP_USERNAME"),
		SMTPPassword:  os.Getenv("SMTP_PASSWORD"),
		EmailFromAddr: os.Getenv("EMAIL_FROM_ADDRESS"),
		EmailFromName: getEnv("EMAIL_FROM_NAME", "Blood Donation"),

		GoogleOAuthClientID:     os.Getenv("GOOGLE_OAUTH_CLIENT_ID"),
		GoogleOAuthClientSecret: os.Getenv("GOOGLE_OAUTH_CLIENT_SECRET"),
		GoogleOAuthRedirectURL:  os.Getenv("GOOGLE_OAUTH_REDIRECT_URL"),
	}

	if cfg.DatabaseURL == "" {
		return Config{}, fmt.Errorf("DATABASE_URL is required")
	}
	if cfg.JWTSecret == "" {
		return Config{}, fmt.Errorf("JWT_SECRET is required")
	}

	return cfg, nil
}

// getEnvDuration parses a Go duration string (e.g. "15m", "720h") from the
// environment, falling back when unset or unparseable.
func getEnvDuration(key string, fallback time.Duration) time.Duration {
	if v := os.Getenv(key); v != "" {
		if d, err := time.ParseDuration(v); err == nil {
			return d
		}
	}
	return fallback
}

// getEnv returns the value of an env var, or a fallback when it is unset/empty.
func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// splitAndTrim splits a comma-separated list into trimmed, non-empty values.
// Returns nil for an empty string so callers can treat "unset" as "no entries".
func splitAndTrim(csv string) []string {
	if strings.TrimSpace(csv) == "" {
		return nil
	}
	parts := strings.Split(csv, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if t := strings.TrimSpace(p); t != "" {
			out = append(out, t)
		}
	}
	return out
}
