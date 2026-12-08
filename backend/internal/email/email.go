// Package email sends transactional email (match alerts, verification, password
// reset). A Mailer is dependency-injected: SMTPMailer talks to an SMTP relay
// (Brevo in production) and LogMailer just logs, so the whole flow runs locally
// and in tests without credentials.
package email

import (
	"context"
	"fmt"
	"log/slog"
	"net/smtp"
	"strings"
)

// Message is one email. Text is an optional plain-text alternative.
type Message struct {
	To      string
	Subject string
	HTML    string
	Text    string
}

// Mailer delivers a Message. Implementations must be safe for concurrent use.
type Mailer interface {
	Send(ctx context.Context, m Message) error
}

// Config holds SMTP settings read from the environment.
type Config struct {
	Host      string
	Port      string
	Username  string
	Password  string
	FromEmail string
	FromName  string
}

// Configured reports whether enough is set to actually send mail.
func (c Config) Configured() bool {
	return c.Host != "" && c.Port != "" && c.FromEmail != ""
}

// New returns an SMTPMailer when configured, otherwise a LogMailer so the app
// runs without credentials (dev/test).
func New(cfg Config, logger *slog.Logger) Mailer {
	if cfg.Configured() {
		logger.Info("email: using SMTP mailer", "host", cfg.Host, "from", cfg.FromEmail)
		return &SMTPMailer{cfg: cfg}
	}
	logger.Info("email: SMTP not configured — using log-only mailer")
	return &LogMailer{logger: logger}
}

// LogMailer records emails via slog instead of sending them.
type LogMailer struct{ logger *slog.Logger }

func (l *LogMailer) Send(_ context.Context, m Message) error {
	l.logger.Info("email (log-only)", "to", m.To, "subject", m.Subject)
	return nil
}

// SMTPMailer sends a MIME multipart/alternative message over SMTP. net/smtp's
// SendMail upgrades to STARTTLS automatically on a submission port (587).
type SMTPMailer struct{ cfg Config }

func (s *SMTPMailer) Send(_ context.Context, m Message) error {
	addr := s.cfg.Host + ":" + s.cfg.Port
	auth := smtp.PlainAuth("", s.cfg.Username, s.cfg.Password, s.cfg.Host)
	from := fmt.Sprintf("%s <%s>", s.cfg.FromName, s.cfg.FromEmail)

	const boundary = "bd_alt_boundary_7f3a"
	var b strings.Builder
	b.WriteString("From: " + from + "\r\n")
	b.WriteString("To: " + m.To + "\r\n")
	b.WriteString("Subject: " + m.Subject + "\r\n")
	b.WriteString("MIME-Version: 1.0\r\n")
	b.WriteString("Content-Type: multipart/alternative; boundary=\"" + boundary + "\"\r\n\r\n")
	if m.Text != "" {
		b.WriteString("--" + boundary + "\r\n")
		b.WriteString("Content-Type: text/plain; charset=UTF-8\r\n\r\n")
		b.WriteString(m.Text + "\r\n\r\n")
	}
	b.WriteString("--" + boundary + "\r\n")
	b.WriteString("Content-Type: text/html; charset=UTF-8\r\n\r\n")
	b.WriteString(m.HTML + "\r\n\r\n")
	b.WriteString("--" + boundary + "--\r\n")

	if err := smtp.SendMail(addr, auth, s.cfg.FromEmail, []string{m.To}, []byte(b.String())); err != nil {
		return fmt.Errorf("smtp send: %w", err)
	}
	return nil
}
