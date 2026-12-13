# 🛡️ Security Best Practices & Hardening

Security guidelines and built-in protections provided by Padi Rust Api Framework.

---

## 📋 Table of Contents

- [🛡️ Security Best Practices & Hardening](#security-best-practices--hardening)
- [🔒 1. SQL Injection Prevention](#1-sql-injection-prevention)
- [🔑 2. Password Hashing (Bcrypt)](#2-password-hashing-bcrypt)
- [🎫 3. Stateless JWT Bearer Token Security](#3-stateless-jwt-bearer-token-security)
- [🌐 4. CORS Hardening](#4-cors-hardening)
- [🔐 5. Admin UI & IP Allowlist (`/_padibase`)](#5-admin-ui--ip-allowlist-_padibase)
- [🛡️ 6. Input Validation & Sanitization](#6-input-validation--sanitization)
- [📁 7. File Upload Traversal & Extension Hardening](#7-file-upload-traversal--extension-hardening)

---

## 🔒 1. SQL Injection Prevention

The Padi Query Builder (`Query::table`) and ActiveRecord utilize prepared statements with parameterized inputs (`Val::from(...)`), eliminating SQL injection risks:

```rust
// Inputs are always bound as parameters, never concatenated
Query::table("users")
    .where_eq("email", user_supplied_email)
    .first()
    .await?;
```

In addition, column and table identifiers are strictly validated against injection patterns before query compilation.

---

## 🔑 2. Password Hashing (Bcrypt)

All user passwords are encrypted using Bcrypt via `padi_core::hash`:

```rust
use padi_core::hash;

// Hash password:
let hashed = hash::make(plain_password);

// Verify password:
let is_valid = hash::check(input_password, &hashed);
```

---

## 🎫 3. Stateless JWT Bearer Token Security

Tokens use HMAC SHA-256 signatures with configured expiration:
- Signed using `JWT_SECRET` from `.env` (the framework enforces a minimum of 32 characters and refuses to start in production with weak or default secrets).
- Configurable session lifetimes via `JWT_EXPIRY_DAYS` (default `14`), `JWT_REMEMBER_DAYS` (default `30`), and `ADMIN_JWT_EXPIRY_DAYS` (default `7`), plus `remember: false` for short **1-day** sessions.
- Embedded `tokenKey` revocation: logout, password change/reset, and admin deletion immediately invalidate `SESSION_CACHE`.
- Single-purpose e-mail `verification` JWTs cannot be used as Bearer / `?token=` session credentials.
- Transmitted in HTTP Header: `Authorization: Bearer <token>`.

---

## 🌐 4. CORS Hardening

In production, avoid wildcards (`*`) and specify your exact domains in `.env`:

```env
CORS_ALLOWED_ORIGINS=https://app.yourdomain.com,https://admin.yourdomain.com
```

---

## 🔐 5. Admin UI & IP Allowlist (`/_padibase`)

In production, keep `APP_HOST=127.0.0.1` behind a reverse proxy or restrict access to `/_padibase`, `/dashboard`, and admin APIs (`/api/admins/*`, `/api/collections/*`, `/api/tables/*`, `/api/functions/*`, `/api/settings/*`, `/api/backups/*`, `/api/cron/*`, `/api/sql/*`, and API collection export routes) using `.env`:

```env
# Set to false to completely disable /_padibase and /dashboard UI (returns 404)
ADMIN_UI_ENABLED=true

# Comma-separated IP allowlist for admin UI & admin APIs (supports `localhost`, IPv4, IPv6)
# Leave empty or `*` to allow from any IP (only recommended behind VPN/reverse proxy auth)
ADMIN_ALLOWED_IPS=127.0.0.1,::1

# Reverse proxy IP resolution (reads X-Forwarded-For from the right)
TRUST_PROXY=false
TRUST_PROXY_HOPS=1
```

- When `ADMIN_ALLOWED_IPS` is set, requests from unlisted IPs — as well as requests whose client IP cannot be determined (**fail-closed**) — receive `403 Forbidden`, while public/app routes (`/api/{collection}`, `/api/fn/*`) remain accessible.
- `X-Forwarded-For` and `X-Real-IP` are only honoured when `TRUST_PROXY=true` or the TCP peer is a loopback address, and `X-Forwarded-For` is parsed from the **right** using `TRUST_PROXY_HOPS` (e.g. `2` for Cloudflare → nginx) so clients cannot spoof their IP for rate limiting or `ADMIN_ALLOWED_IPS`.

---

## 🛡️ 6. Input Validation & Sanitization

Always validate incoming request bodies using `Validator`:

```rust
let d = Validator::new(
    &body,
    &[
        ("name", "required|string|min:2|max:100"),
        ("email", "required|email|unique:users,email"),
    ],
)
.validate()
.await?;
```

---

## 📁 7. File Upload Traversal & Extension Hardening

`padi_core::file::File` enforces:
1. **Blacklist of Dangerous Extensions:** `.php`, `.exe`, `.bat`, `.sh`, `.py`, `.js`, `.dll`, etc.
2. **Whitelist Validation:** Rejects any extension not explicitly specified in `UploadOptions.allowed_types`.
3. **Randomized UUIDs:** Filenames are replaced with unguessable UUID v4 strings to prevent enumeration and overwriting attacks.
4. **Path Traversal Protection:** Validates paths to keep files within `storage/uploads`.
