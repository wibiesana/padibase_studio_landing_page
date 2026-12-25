# ⚙️ Configuration Guide — PadiBase Studio

**PadiBase Studio** loads its environment configurations from the `.env` file at application startup.

---

## 📋 Environment Variables Overview

| Key | Default | Description |
| :--- | :--- | :--- |
| `APP_NAME` | `PadiBase Studio` | Application display name returned in `/api/` metadata and Studio UI |
| `APP_ENV` | `development` | Application environment mode (`development`, `production`, `test`) |
| `APP_DEBUG` | `true` | Enable detailed debug logs and error details (`true` or `false`) |
| `APP_HOST` | `127.0.0.1` | Host address for the HTTP server |
| `APP_PORT` | `8085` | Port for the PadiBase HTTP server and Studio dashboard |
| `DB_DRIVER` | `sqlite` | Database engine (`sqlite`, `mysql`, `mariadb`, `pgsql`, `postgres`) |
| `DB_DATABASE` | `padi_data/padi.db`| SQLite database file path, or database name for MySQL/PostgreSQL |
| `DATABASE_URL` | - | Direct database connection string (e.g. `postgres://user:pass@127.0.0.1:5432/padibase`) |
| `DB_HOST` | `127.0.0.1` | Database server host (when not using `DATABASE_URL`) |
| `DB_PORT` | `3306` (or `5432`) | Database server port |
| `DB_USERNAME` | `root` | Database username |
| `DB_PASSWORD` | - | Database user password |
| `JWT_SECRET` | - | Cryptographic secret for signing JWT tokens (minimum 32 characters) |
| `JWT_EXPIRY_DAYS` | `14` | Default user session JWT lifetime in days (`remember` omitted) |
| `JWT_REMEMBER_DAYS` | `30` | User session JWT lifetime in days when `remember: true` |
| `ADMIN_JWT_EXPIRY_DAYS` | `7` | Superuser session JWT lifetime in days (`remember: false` issues a 1-day token) |
| `CORS_ALLOWED_ORIGINS` | `*` | Comma-separated list of allowed CORS origins, or `*` for all |
| `RATE_LIMIT_PER_MINUTE` | `0` | Global per-IP API rate limit per minute (`0` = disabled) |
| `AUTH_RATE_LIMIT_PER_MINUTE` | `60` | Per-IP rate limit for auth-sensitive endpoints (login, register, reset) |
| `TRUST_PROXY` | `false` | Trust `X-Forwarded-For` / `X-Real-IP` from non-loopback reverse proxies (`true` or `false`) |
| `TRUST_PROXY_HOPS` | `1` | Number of trusted reverse-proxy hops (reads `X-Forwarded-For` from the right) |
| `RESPONSE_FORMAT` | `full` | Standardized API response structure format (`full` / `simple` / `raw`) |
| `STORAGE_DIR` | `./padi_data/storage` | Local directory for decoupled file storage buckets |
| `MAX_UPLOAD_MB` | `50` | Maximum size in MiB for a single uploaded file |
| `STORAGE_MAX_TOTAL_MB` | `0` | Optional total local storage quota in MiB (`0` = unlimited) |
| `ADMIN_UI_ENABLED` | `true` | Enable or disable `/_padibase` and `/dashboard` Admin UI (`true` or `false`) |
| `ADMIN_ALLOWED_IPS` | - | Comma-separated IP allowlist for Admin UI and admin APIs |
| `PADI_PUBLIC_ENABLED` | `false` | Enable public SPA/static hosting at `/` from `PADI_PUBLIC_DIR` (`true` or `false`) |
| `PADI_PUBLIC_DIR` | `./padi_public` | Directory containing built static/SPA assets (`index.html`, JS, CSS) |

---

## 🔒 Production Security Recommendations

1. **Environment Mode:** Set `APP_ENV=production` and `APP_DEBUG=false` in live environments.
2. **Cryptographic Secrets:** Ensure `JWT_SECRET` is at least 32 characters long with high entropy.
3. **CORS Whitelist:** Restrict `CORS_ALLOWED_ORIGINS` to your production frontend domain (e.g. `https://my-app.com`).
4. **Decoupled Storage:** Storage files reside in `./padi_data/storage`. Ensure regular backups of `./padi_data`.
5. **Reverse Proxy & CDN (`TRUST_PROXY`):** If PadiBase runs behind a reverse proxy (Nginx, Caddy, Traefik, Cloudflare Tunnel) or CDN (such as Cloudflare), set `TRUST_PROXY=true` in `.env` and adjust `TRUST_PROXY_HOPS` to match the proxy chain (e.g. `1` for a single proxy, `2` for Cloudflare → Nginx) so rate limiting and `ADMIN_ALLOWED_IPS` resolve the real client IP.

---

## 🌐 Public SPA & Static Hosting (`padi_public`)

PadiBase can serve a built Single-Page Application (Vue, Quasar, React, Vite, etc.) or static website directly from `./padi_public` at the root path (`/`):

```env
PADI_PUBLIC_ENABLED=true
PADI_PUBLIC_DIR=./padi_public
```

- **First-Run Console Setup & Default Placeholder (`index.html`):** When running PadiBase for the first time without `.env` (`padiBase init` or `padiBase serve` in an interactive terminal), the console setup wizard asks whether to enable `PADI_PUBLIC_ENABLED` and lets you customize `PADI_PUBLIC_DIR`. Whenever `PADI_PUBLIC_ENABLED=true`, PadiBase automatically creates `PADI_PUBLIC_DIR` and generates a lightweight *"Under Development"* `index.html` if one does not already exist (existing `index.html` files are never overwritten), and logs the active public URL on startup.
- **Root & SPA Fallback:** When `PADI_PUBLIC_ENABLED=true`, `/` serves `padi_public/index.html` and unknown non-API routes without a static file extension fall back to `index.html` for client-side routing. When `false`, `/` returns `404 Not Found` and does **not** redirect to `/_padibase/`.
- **Admin UI Isolation:** `/_padibase/` remains dedicated to the Admin Studio UI and is only accessible when explicitly visited.
- **API Performance & Caching:** Static assets (`GET`/`HEAD`) are streamed (`ReaderStream`) with proxy/CDN-compatible `ETag` / `304 Not Modified` and `Cache-Control` headers, and bypass the API rate-limiter and session middleware so public traffic does not burden `/api/*`.
- **Reserved Prefixes:** `/api/*`, `/_padibase/*`, and `/dashboard/*` are reserved by PadiBase and will not be shadowed by `padi_public`.

### Framework Compatibility Notes
- **Static / SPA Export Only (No Node.js SSR):** `padi_public` serves static files only. Frameworks like **Next.js** (`output: 'export'`), **Nuxt** (`ssr: false` / `nuxi generate`), and **SvelteKit** (`adapter-static`) must be built in static/SPA export mode rather than Node.js SSR mode.
- **Root Base Path (`/`):** Ensure your framework's `base` / `publicPath` build setting is set to `/` (the default in most frameworks), not a subpath.
- **Avoid Backend Route Prefixes:** Client-side SPA routes must not start with `/api/*`, `/_padibase/*`, or `/dashboard/*`, as those paths are handled by PadiBase.
- **Dots (`.`) in URLs:** Requests whose final path segment contains a dot other than `.html`/`.htm` (e.g. `.js`, `.css`, `.png`) are treated as static asset requests and return `404` if missing instead of falling back to `index.html`. Avoid using dots in client-side route parameters (e.g. `/profile/john.doe`).

---

## 📧 Email Templates (Mail & SMTP)

SMTP connection settings (`SMTP_ENABLED`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_ENCRYPTION`, `SMTP_FROM_NAME`, `SMTP_FROM_ADDRESS`) are configured strictly via `.env` and require a server restart to apply.

Email **content templates** (subject and HTML body) can be customized live in **PadiBase Studio → Settings → Mail & SMTP → Email Templates** with **no restart required**. Overrides are persisted in system settings under `email_templates` and automatically wrapped in PadiBase's base HTML email layout.

| Template Key | Description | Available Variables |
|---|---|---|
| `welcome` | Sent after user registration | `{appName}`, `{appUrl}`, `{name}`, `{email}`, `{collection}` |
| `verification` | Email address verification link/token | `{appName}`, `{appUrl}`, `{email}`, `{token}`, `{verifyUrl}` |
| `otp` | One-time login code (Email OTP) | `{APP_NAME}`, `{EMAIL}`, `{OTP_CODE}`, `{EXPIRES_LABEL}` |
| `forgot_password` | Password reset token request | `{appName}`, `{appUrl}`, `{email}`, `{token}` |
| `password_changed` | Security alert after password change | `{appName}`, `{appUrl}`, `{email}`, `{date}` |
| `admin_created` | New superuser account notice (label: **Superuser Created**) | `{appName}`, `{appUrl}`, `{email}` |

**Where email ON/OFF toggles live:**
- **`Register` tab (`AUTH & SECURITY`)**: **Allow Public Register** (default `ON`), **Require Email Verification** (default `OFF`), and per-table **Send Welcome Email** (default `OFF`, shown only when verification is `OFF`).
- **`Forgot Pw` tab (`AUTH & SECURITY`)**: **Send Forgot Password Email** (default `ON`).
- **`Reset Pw` / `Change Pw` tabs (`AUTH & SECURITY`)**: **Send Password Changed Email** (default `ON`).
- **`Settings → Superusers → Add New Superuser`**: **Send Superuser Created Email** (default `OFF`) with optional custom recipient (`email_events.admin_created_to`; empty = new superuser's email).
- When `SMTP_ENABLED=false` in `.env`, all automatic emails are silently skipped regardless of toggle state.

**Editor actions:**
- **Insert variable**: Click any variable chip to append its placeholder to the HTML body.
- **Load Example**: Loads the built-in default template into the editor so you can modify it before saving (does not overwrite the database until you click **Save Template**).
- **Reset to Default**: Removes the saved override and reverts to PadiBase's built-in default template.
- **Send Test Email**: Preview any template (`test`, `welcome`, `verification`, `otp`, `forgot_password`, `password_changed`, `admin_created`) via `POST /api/settings/test-email`.

### Managing Email Templates via CLI (Development Only)

When `APP_ENV=development`, you can also inspect, update, and reset templates from the terminal using `padibase email`:

```bash
# List all email templates and their status (DEFAULT / CUSTOM)
padibase email show

# View full subject & HTML body for a specific template
padibase email show otp

# Update subject only (keeps existing body)
padibase email set welcome --subject "Selamat datang di {appName}!"

# Update subject & inline HTML body
padibase email set otp --subject "Kode Login {APP_NAME}" --body "<h2>{OTP_CODE}</h2><p>Berlaku {EXPIRES_LABEL}</p>"

# Update HTML body from a file
padibase email set verification --body-file ./templates/verify.html

# Reset a single template or all templates back to built-in defaults
padibase email reset otp
padibase email reset all
```
