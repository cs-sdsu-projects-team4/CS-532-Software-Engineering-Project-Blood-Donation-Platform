package http

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/blood-donation/backend/internal/auth"
	"github.com/blood-donation/backend/internal/domain"
	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5"
)

// oauthGoogleConfig holds Google OAuth client settings. OAuth is offered only
// when all three are set.
type oauthGoogleConfig struct {
	ClientID     string
	ClientSecret string
	RedirectURL  string
}

func (c oauthGoogleConfig) configured() bool {
	return c.ClientID != "" && c.ClientSecret != "" && c.RedirectURL != ""
}

const oauthStateCookie = "bd_oauth_state"

func randomHex(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// oauthProviders handles GET /api/v1/auth/oauth/providers — tells the SPA which
// buttons to show.
func (h *apiHandler) oauthProviders(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]bool{"google": h.oauthGoogle.configured()})
}

// googleLogin handles GET /api/v1/auth/oauth/google/login — redirect the browser
// to Google's consent screen.
func (h *apiHandler) googleLogin(w http.ResponseWriter, r *http.Request) {
	if !h.oauthGoogle.configured() {
		writeError(w, http.StatusNotFound, "not_found", "google sign-in is not configured")
		return
	}
	state := randomHex(16)
	http.SetCookie(w, &http.Cookie{
		Name:     oauthStateCookie,
		Value:    state,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   600,
	})
	q := url.Values{}
	q.Set("client_id", h.oauthGoogle.ClientID)
	q.Set("redirect_uri", h.oauthGoogle.RedirectURL)
	q.Set("response_type", "code")
	q.Set("scope", "openid email profile")
	q.Set("state", state)
	q.Set("access_type", "online")
	q.Set("prompt", "select_account")
	http.Redirect(w, r, "https://accounts.google.com/o/oauth2/v2/auth?"+q.Encode(), http.StatusFound)
}

// googleCallback handles GET /api/v1/auth/oauth/google/callback.
func (h *apiHandler) googleCallback(w http.ResponseWriter, r *http.Request) {
	if !h.oauthGoogle.configured() {
		writeError(w, http.StatusNotFound, "not_found", "google sign-in is not configured")
		return
	}
	// CSRF: the state param must match the cookie we set.
	stateCookie, err := r.Cookie(oauthStateCookie)
	if err != nil || stateCookie.Value == "" || stateCookie.Value != r.URL.Query().Get("state") {
		h.redirectOAuthError(w, r, "state")
		return
	}
	code := r.URL.Query().Get("code")
	if code == "" {
		h.redirectOAuthError(w, r, "nocode")
		return
	}

	info, err := h.exchangeGoogleCode(r.Context(), code)
	if err != nil {
		h.logger.Error("google oauth exchange", "err", err)
		h.redirectOAuthError(w, r, "exchange")
		return
	}
	if info.Email == "" || !info.EmailVerified {
		h.redirectOAuthError(w, r, "email")
		return
	}
	email := strings.ToLower(strings.TrimSpace(info.Email))

	// Find the account by email, or create a donor. Google has verified the
	// email, so the account is created verified; stage-2 screening still applies.
	var userID int64
	var role auth.Role
	switch u, err := h.queries.GetUserByEmail(r.Context(), email); {
	case err == nil:
		userID, role = u.ID, auth.Role(u.Role)
	case errors.Is(err, pgx.ErrNoRows):
		userID, role, err = h.createOAuthDonor(r.Context(), email, info.Name)
		if err != nil {
			h.logger.Error("create oauth donor", "err", err)
			h.redirectOAuthError(w, r, "create")
			return
		}
	default:
		h.logger.Error("oauth get user", "err", err)
		h.redirectOAuthError(w, r, "lookup")
		return
	}

	tokens, err := h.tokens.IssuePair(userID, role)
	if err != nil {
		h.serverError(w, "issue tokens", err)
		return
	}

	// Hand tokens to the SPA via the URL fragment (never sent to servers/logs).
	frag := url.Values{}
	frag.Set("access_token", tokens.AccessToken)
	frag.Set("refresh_token", tokens.RefreshToken)
	frag.Set("token_type", tokens.TokenType)
	frag.Set("expires_in", strconv.Itoa(tokens.ExpiresIn))
	http.Redirect(w, r, h.appBaseURL+"/oauth/callback#"+frag.Encode(), http.StatusSeeOther)
}

func (h *apiHandler) redirectOAuthError(w http.ResponseWriter, r *http.Request, reason string) {
	http.Redirect(w, r, h.appBaseURL+"/login?oauth_error="+reason, http.StatusSeeOther)
}

// googleUserInfo is the subset of Google's userinfo we use.
type googleUserInfo struct {
	Email         string `json:"email"`
	EmailVerified bool   `json:"email_verified"`
	Name          string `json:"name"`
}

// exchangeGoogleCode swaps an auth code for tokens, then fetches userinfo.
func (h *apiHandler) exchangeGoogleCode(ctx context.Context, code string) (googleUserInfo, error) {
	client := &http.Client{Timeout: 10 * time.Second}

	form := url.Values{}
	form.Set("code", code)
	form.Set("client_id", h.oauthGoogle.ClientID)
	form.Set("client_secret", h.oauthGoogle.ClientSecret)
	form.Set("redirect_uri", h.oauthGoogle.RedirectURL)
	form.Set("grant_type", "authorization_code")

	req, err := http.NewRequestWithContext(ctx, http.MethodPost,
		"https://oauth2.googleapis.com/token", strings.NewReader(form.Encode()))
	if err != nil {
		return googleUserInfo{}, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	resp, err := client.Do(req)
	if err != nil {
		return googleUserInfo{}, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return googleUserInfo{}, fmt.Errorf("token endpoint %d: %s", resp.StatusCode, string(body))
	}
	var tok struct {
		AccessToken string `json:"access_token"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&tok); err != nil {
		return googleUserInfo{}, err
	}
	if tok.AccessToken == "" {
		return googleUserInfo{}, errors.New("no access token from google")
	}

	infoReq, err := http.NewRequestWithContext(ctx, http.MethodGet,
		"https://openidconnect.googleapis.com/v1/userinfo", nil)
	if err != nil {
		return googleUserInfo{}, err
	}
	infoReq.Header.Set("Authorization", "Bearer "+tok.AccessToken)
	infoResp, err := client.Do(infoReq)
	if err != nil {
		return googleUserInfo{}, err
	}
	defer infoResp.Body.Close()
	if infoResp.StatusCode != http.StatusOK {
		return googleUserInfo{}, fmt.Errorf("userinfo endpoint %d", infoResp.StatusCode)
	}
	var info googleUserInfo
	if err := json.NewDecoder(infoResp.Body).Decode(&info); err != nil {
		return googleUserInfo{}, err
	}
	return info, nil
}

// createOAuthDonor creates a verified donor account (random unusable password,
// no blood type — set later in screening) and its profile, in one transaction.
func (h *apiHandler) createOAuthDonor(ctx context.Context, email, name string) (int64, auth.Role, error) {
	hash, err := auth.HashPassword(randomHex(32)) // unusable password; they sign in via Google
	if err != nil {
		return 0, "", err
	}
	fullName := strings.TrimSpace(name)
	if fullName == "" {
		fullName = email
	}

	tx, err := h.pool.Begin(ctx)
	if err != nil {
		return 0, "", err
	}
	defer tx.Rollback(ctx)
	qtx := store.New(tx)

	user, err := qtx.CreateUser(ctx, store.CreateUserParams{
		Email:         email,
		PasswordHash:  hash,
		Role:          store.UserRoleDonor,
		FullName:      fullName,
		Phone:         optText(""),
		EmailVerified: true, // Google verified the address
	})
	if err != nil {
		return 0, "", err
	}
	if _, err := qtx.CreateDonorProfile(ctx, store.CreateDonorProfileParams{
		UserID:        user.ID,
		BloodType:     string(domain.BloodUnknown),
		IsAgeEligible: true,
		IsAvailable:   true,
		TravelRadiusM: 10000,
	}); err != nil {
		return 0, "", err
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, "", err
	}
	return user.ID, auth.RoleDonor, nil
}
