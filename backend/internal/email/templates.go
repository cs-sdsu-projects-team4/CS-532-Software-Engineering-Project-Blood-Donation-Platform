package email

import (
	"fmt"
	"html"
)

const (
	brandName  = "Blood Donation"
	brandColor = "#b91c1c" // deep red, matches the web app's primary
)

// Layout wraps content in a responsive, email-client-safe HTML shell (inline
// styles + tables, since email clients ignore <style>/external CSS).
func Layout(heading, bodyHTML string) string {
	return `<!doctype html><html><body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b;">` +
		`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:24px 0;"><tr><td align="center">` +
		`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e4e4e7;">` +
		`<tr><td style="background:` + brandColor + `;padding:20px 28px;color:#ffffff;font-size:18px;font-weight:bold;">` + brandName + `</td></tr>` +
		`<tr><td style="padding:28px;">` +
		`<h1 style="margin:0 0 16px;font-size:20px;color:#18181b;">` + heading + `</h1>` +
		bodyHTML +
		`</td></tr>` +
		`<tr><td style="padding:18px 28px;background:#fafafa;border-top:1px solid #e4e4e7;font-size:12px;color:#71717a;line-height:1.5;">` +
		`You received this email from the ` + brandName + ` platform, a university software-engineering prototype. ` +
		`The clinic always makes the final eligibility decision in person.` +
		`</td></tr>` +
		`</table></td></tr></table></body></html>`
}

// button renders an email-safe call-to-action button.
func button(label, url string) string {
	return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0;"><tr>` +
		`<td style="border-radius:8px;background:` + brandColor + `;">` +
		`<a href="` + url + `" style="display:inline-block;padding:12px 24px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;">` +
		label + `</a></td></tr></table>`
}

func para(text string) string {
	return `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">` + text + `</p>`
}

// VerifyEmail builds the account email-verification message.
func VerifyEmail(verifyURL string) Message {
	body := para("Thanks for registering as a blood donor. Confirm your email address to activate your account and start receiving requests.") +
		button("Verify my email", html.EscapeString(verifyURL)) +
		`<p style="margin:0;font-size:13px;color:#71717a;">This link expires in 24 hours. If you didn't create an account, you can ignore this email.</p>`
	return Message{
		Subject: "Verify your email",
		HTML:    Layout("Confirm your email", body),
		Text:    "Confirm your email to activate your Blood Donation account: " + verifyURL,
	}
}

// PasswordReset builds the password-reset email.
func PasswordReset(resetURL string) Message {
	body := para("We received a request to reset your password. Click below to choose a new one.") +
		button("Reset my password", html.EscapeString(resetURL)) +
		`<p style="margin:0;font-size:13px;color:#71717a;">This link expires in 1 hour. If you didn't request this, you can safely ignore this email — your password won't change.</p>`
	return Message{
		Subject: "Reset your password",
		HTML:    Layout("Reset your password", body),
		Text:    "Reset your Blood Donation password: " + resetURL,
	}
}

// MatchNotification builds the "a nearby clinic needs your blood" alert.
func MatchNotification(bloodType, clinicName, appURL string) Message {
	bt := html.EscapeString(bloodType)
	cn := html.EscapeString(clinicName)
	body := para(fmt.Sprintf(
		"A nearby clinic, <strong>%s</strong>, urgently needs <strong>%s</strong> blood and you may be a match.", cn, bt)) +
		para("Open the app to review the request and, if you can help, accept it and book a time.") +
		button("Review the request", html.EscapeString(appURL)) +
		`<p style="margin:0;font-size:13px;color:#71717a;">If you can't donate right now, no action is needed.</p>`
	text := fmt.Sprintf(
		"A nearby clinic (%s) urgently needs %s blood and you may be a match. Open the app to respond: %s",
		clinicName, bloodType, appURL)
	return Message{
		Subject: fmt.Sprintf("Urgent: %s blood needed near you", bloodType),
		HTML:    Layout("You may be able to help", body),
		Text:    text,
	}
}
