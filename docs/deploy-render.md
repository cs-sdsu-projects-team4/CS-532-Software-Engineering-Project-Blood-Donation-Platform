# Deploying to Render (free tier)

This repo ships a **Render Blueprint** (`render.yaml`) that provisions the whole stack for free:

| Service | What it is |
|---|---|
| `blood-donation-db` | PostgreSQL + PostGIS (free plan) |
| `blood-donation-api` | The Go API (Docker). Applies DB migrations on boot and binds Render's `$PORT`. |
| `blood-donation-web` | The React app (static site) |

> **Free-tier caveats.** The API **spins down after ~15 min idle** and takes ~30–60s to wake on the
> next request (hit it once before a demo). The free database is **deleted after ~90 days** — when
> that happens, recreate it and the API re-runs migrations automatically on its next deploy.

---

## Prerequisites
1. The repo is pushed to GitHub and `render.yaml` is on the branch you'll deploy (merge this PR to `main`).
2. A free **Render** account (sign in with GitHub): <https://render.com>.
3. *(Optional, for real email)* a **Brevo** account with an SMTP key.

## 1. Create the Blueprint
1. Render Dashboard → **New +** → **Blueprint**.
2. Connect your GitHub and select this repository. Render reads `render.yaml` and shows the 3 resources.
3. You'll be prompted for the env vars marked `sync: false`. Set what you need now (you can edit later):
   - **`BOOTSTRAP_ADMIN_EMAIL` + `BOOTSTRAP_ADMIN_PASSWORD`** — set **both** to create the first
     `system_admin` on the fresh database (this is how you log in and create clinics/staff).
   - **Brevo (optional):** `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_USERNAME`, `SMTP_PASSWORD` (the SMTP
     **key**, not your account password), `EMAIL_FROM_ADDRESS`. Leave blank to use a log-only mailer
     (no email actually sent).
   - `JWT_SECRET` is generated automatically — leave it.
4. Click **Apply**. Render creates the database, builds the API Docker image, and builds the web app.

## 2. Fix the cross-service URLs (one time)
Render assigns each service a real URL that **may differ** from the predicted values in `render.yaml`
(it appends a suffix if the name is taken). After the first deploy, open each service, copy its real
`…onrender.com` URL, and set these three vars to match:

| Service | Variable | Value |
|---|---|---|
| `blood-donation-web` | `VITE_API_BASE_URL` | `https://<api-url>/api` |
| `blood-donation-api` | `CORS_ALLOWED_ORIGINS` | `https://<web-url>` (scheme + host, **no** trailing slash) |
| `blood-donation-api` | `APP_BASE_URL` | `https://<web-url>` |

Then redeploy:
- **web** — `VITE_API_BASE_URL` is **build-time**, so use **"Clear build cache & deploy"**.
- **api** — a normal "Deploy latest" picks up the new env vars.

## 3. Verify
```bash
curl https://<api-url>/healthz    # {"status":"ok"}
curl https://<api-url>/readyz     # DB reachable
```
Open `https://<web-url>`, and log in with the bootstrap admin you set in step 1. Create a clinic and
staff, raise + approve a request, and confirm the donor flow via the API/mobile app.

## Optional: Google OAuth
Set `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, and
`GOOGLE_OAUTH_REDIRECT_URL=https://<api-url>/api/v1/auth/oauth/google/callback` on the API service, and
add that redirect URL to your Google Cloud OAuth client. Leave unset to hide "Continue with Google".

## How it works (notes)
- **Migrations:** the API image bundles `goose` + the `migrations/`. With `RUN_MIGRATIONS=true`
  (set in `render.yaml`) the entrypoint applies them on every boot, retrying until the DB is reachable.
- **PostGIS:** enabled by migration `0001` (`CREATE EXTENSION postgis`) — Render Postgres supports it.
- **Port:** the entrypoint binds the API to Render's injected `$PORT`.
- **CORS:** the web and API are on different origins, so the API allows `CORS_ALLOWED_ORIGINS`
  (locally, the Vite proxy makes requests same-origin and no CORS is needed).

## Troubleshooting
- **Web loads but API calls fail (CORS / network):** confirm `VITE_API_BASE_URL` points at the real API
  URL and ends in `/api` (rebuild the web after changing it), and that `CORS_ALLOWED_ORIGINS` is the
  **exact** web origin (scheme + host, no trailing slash).
- **API won't start:** check its logs for migration errors; confirm `DATABASE_URL` is wired (it is, via
  the blueprint) and the database finished provisioning.
- **First request is slow:** expected on free tier (cold start).

