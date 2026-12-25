# 🔐 Authentication & Identity Management

**PadiBase Studio** features military-grade identity security powered by **Argon2id** password hashing, stateless **JSON Web Tokens (JWT)**, brute-force rate-limiting, and autonomous **Auth Collections** that generate complete authentication APIs automatically.

---

## 📋 Table of Contents

1. [🛡️ Security Architecture](#1-security-architecture)
2. [👑 Superuser Gateway (/api/admins)](#2-superuser-gateway-apiadmins)
3. [👥 Auth Collections (/api/collections/:authTable)](#3-auth-collections-apicollectionsauthtable)
4. [🔑 Authentication Endpoints Specification](#4-authentication-endpoints-specification)
5. [🔄 Token Rotation & TokenKey Session Revocation](#5-token-rotation--tokenkey-session-revocation)
6. [🛡️ Brute-Force Rate Limiting Protection](#6-brute-force-rate-limiting-protection)
7. [🧩 Multi-Method Authentication (Password, OTP, OAuth2, TOTP & MFA)](#7-multi-method-authentication-password-otp-oauth2-totp--mfa)
8. [💻 Usage via PadiBase JS SDK](#8-usage-via-padibase-js-sdk)

---

## 1. 🛡️ Security Architecture

PadiBase cleanly separates identity into two distinct layers:

```text
┌────────────────────────────────────────────────────────────────────────┐
│                      PADIBASE AUTHENTICATION LAYERS                    │
├───────────────────────────────────┬────────────────────────────────────┤
│ 👑 Superuser Admin Gateway        │ 👥 User Auth Collections           │
├───────────────────────────────────┼────────────────────────────────────┤
│ • Studio dashboard managers       │ • End users / application members  │
│ • Stored in `_admins` table       │ • Configured per Auth collection   │
│ • Full access to all schemas,     │ • Restricted by Access Rules &     │
│   query tools, and settings       │   server-side field projections    │
│ • Endpoint: `/api/admins/*`       │ • Endpoint: `/api/collections/*`   │
└───────────────────────────────────┴────────────────────────────────────┘
```

- **Argon2id Password Hashing**: Winner of the Password Hashing Competition (PHC), resistant to GPU, FPGA, and ASIC-based attacks.
- **Stateless Bearer JWT**: Cryptographically signed using HMAC SHA-256 (`JWT_SECRET`, min 32 characters).

---

## 2. 👑 Superuser Gateway (`/api/admins`)

Authenticates administrators accessing PadiBase Studio at `http://127.0.0.1:8085/_padibase/`.

### Bootstrap & Login Flow:
1. `GET /api/admins/has-admins`: Checks if any admin exists in `_admins`.
2. `POST /api/admins/setup`: One-time setup endpoint for the initial Superuser when the database is empty.
3. `POST /api/admins/auth-with-password`: Authenticates superusers with email and password.

```bash
# Superuser login via curl:
curl -X POST http://127.0.0.1:8085/api/admins/auth-with-password \
  -H "Content-Type: application/json" \
  -d '{
    "identity": "admin@padibase.dev",
    "password": "secure_password_123",
    "remember": true
  }'
```

> In PadiBase Studio (`/_padibase/`), the **Remember me** checkbox controls whether the admin token is persisted in `localStorage` (default) or kept in `sessionStorage` for the current tab/window only (`remember: false` also issues a shorter **1-day** JWT instead of `ADMIN_JWT_EXPIRY_DAYS`).

**Response (200 OK):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "admin": {
    "id": "adm_001",
    "email": "admin@padibase.dev",
    "avatar": 1
  }
}
```

---

## 3. 👥 Auth Collections (`/api/collections/:authTable`)

When you create an **Auth Collection** in Studio (e.g., `users`, `members`, `customers`), PadiBase automatically configures credential columns:

- `email`: Unique, validated email address.
- `username`: Optional unique username.
- `passwordHash`: Argon2id password hash (never returned in API responses).
- `tokenKey`: 32-character random key embedded into JWT token claims.
- `role`: Authorization role (`user`, `admin`, `manager`, etc.).
- `status`: Account status (`active`, `pending`, `banned`).
- `verified`: Boolean indicating email verification status.
- `email_verified_at`: Timestamp of email verification.

---

## 4. 🔑 Authentication Endpoints Specification

Every Auth Collection automatically provides the following endpoints:

### 1. Account Registration
`POST /api/collections/:authTable/register`
```json
{
  "email": "budi@example.com",
  "username": "budisantoso",
  "password": "SecurePassword123!",
  "passwordConfirm": "SecurePassword123!"
}
```
`POST .../register` is **independent of the table's `createRule`** (so `POST /api/:authTable` can remain locked down for admins/logged-in users while sign-up stays open). Public self-registration is controlled by `authOptions.allowRegister` (default: **`true` / ON**). When toggled **OFF** (in **Studio → Tables → API & Rules → Settings → Auth Methods** or via `padibase auth register --table users --disable`), non-admin callers receive `403 Forbidden` while admins can still create users. Non-admin callers are always restricted to `role = "user"` with privileged fields stripped.

### 2. Password Login
`POST /api/collections/:authTable/auth-with-password`
```json
{
  "identity": "budi@example.com",
  "password": "SecurePassword123!",
  "remember": true
}
```
The `identity` field accepts either an `email` or a `username` (exact `email` matches always take precedence over `username`).

#### Session Lifetimes (`remember` & `.env`)
| Context | Default Lifetime | Environment Variable |
|---|---|---|
| User login (`remember` omitted) | **14 days** | `JWT_EXPIRY_DAYS` |
| User login (`remember: true`) | **30 days** | `JWT_REMEMBER_DAYS` |
| User / Admin login (`remember: false`) | **1 day** | *(fixed short session)* |
| Admin login (`remember` true or omitted) | **7 days** | `ADMIN_JWT_EXPIRY_DAYS` |
| E-mail verification token | **7 days** | *(single-purpose; cannot be used as a Bearer login token)* |
| Password reset token | **1 hour** | *(only returned in JSON on local loopback dev; e-mail only otherwise)* |

### 3. Refresh Active JWT Token
`POST /api/collections/:authTable/auth-refresh`
Include header `Authorization: Bearer <TOKEN>` to receive a fresh token. Refreshed tokens preserve the original session's duration (so a 1-day `remember: false` session is never silently extended to 14 or 30 days).

### 4. Request Password Reset
`POST /api/collections/:authTable/request-password-reset`
```json
{
  "email": "budi@example.com"
}
```
Sends a password reset token to the user's email via the configured SMTP server.

### 5. Confirm Password Reset
`POST /api/collections/:authTable/confirm-password-reset`
```json
{
  "token": "reset_token_from_email",
  "password": "NewSecurePassword456!",
  "passwordConfirm": "NewSecurePassword456!"
}
```

### 6. Change Password (Authenticated User)
`POST /api/collections/:authTable/change-password`
```json
{
  "oldPassword": "SecurePassword123!",
  "newPassword": "NewSecurePassword456!",
  "newPasswordConfirm": "NewSecurePassword456!"
}
```

### 7. Request & Confirm Email Verification
- `POST /api/collections/:authTable/request-verification`: Sends account verification email.
- `POST /api/collections/:authTable/confirm-verification`: Confirms verification token.

### 8. Fetch Current Authenticated Profile
`GET /api/collections/:authTable/me`
Header: `Authorization: Bearer <TOKEN>`

---

## 5. 🔄 Token Rotation & TokenKey Session Revocation

PadiBase embeds the `tokenKey` column into JWT claims.
Whenever a user:
1. Changes their password (`change-password`), or
2. Confirms a password reset (`confirm-password-reset`),

PadiBase automatically **regenerates the user's `tokenKey`** in the database (and invalidates `SESSION_CACHE` immediately when revoking or deleting an account/admin). As a result, all previously issued JWT tokens on other devices **become invalid immediately**, thwarting session hijacking attempts.

---

## 6. 🛡️ Brute-Force Rate Limiting Protection

PadiBase enforces built-in **sensitive-path rate limiting**:
- Login, registration, verification, and password change routes are strictly throttled per client IP address.
- Repeated brute-force attempts are blocked with `429 Too Many Requests`.

---

## 7. 🧩 Multi-Method Authentication (Password, OTP, OAuth2, TOTP & MFA)

Each `auth`-type table stores its authentication method settings inside `_tables.options.authOptions` and can be configured in **PadiBase Studio → Tables → API & Rules → Settings → Auth Methods** (no `.env` edits needed for provider credentials).

### Discover Enabled Methods
`GET /api/collections/:authTable/auth-methods` (shortcut: `GET /api/auth/methods`)
Returns active methods and public OAuth2 provider metadata (**never** exposes `clientSecret`).

### 1. Identity/Password Options
- Toggle password login on/off (`password.enabled`).
- Choose allowed `identityFields` (e.g., `email`, `username`, or custom text columns). Exact `email` matches always take precedence over other fields.
- **Require Email Verification (`requireEmailVerification`):** Optional boolean (default `false`). When enabled in **Studio → Auth Methods → Require Email Verification** or via CLI (`padibase auth register --table users --require-verification true`), `POST .../register` (for non-admins) automatically sends a verification email and returns `201 Created` with `{ "verificationRequired": true, "message": "...", "record": ... }` (no JWT `token`), and password/TOTP logins return `403 Forbidden` until the email is verified via `confirm-verification` (or verified by an admin).

### 2. One-Time Password (OTP via Email)
- Backed by the `_otps` system table (salted SHA-256 hash, single-use, max 5 failed attempts, duration `30–3600s`, length `4–8` digits).
- `POST /api/:authTable/request-otp` — sends a numeric login code via SMTP (returns `otpId` and `expiresIn`; in production, never reveals whether an account exists, and `otpCode` is only returned in local loopback development mode for testing without SMTP).
- `POST /api/:authTable/auth-with-otp` — `{ "otpId": "...", "password": "123456" }` (or `"code"`).

### 3. OAuth2 Social Login
- Built-in presets for **Apple**, **Google**, **Microsoft**, **Yandex**, **Facebook**, **GitHub**, **GitLab**, **Bitbucket**, **Discord**, **X/Twitter**, **Spotify**, **Slack**, **Twitch**, **LinkedIn**, and **Kakao**, plus **OpenID Connect / Custom** providers with optional **PKCE** (`code_verifier`).
- Backed by the `_external_auths` system table linking `(collection_id, provider, provider_id)` to user records.
- `POST /api/:authTable/auth-with-oauth2` — `{ "provider": "google", "code": "...", "redirectUrl": "...", "codeVerifier": "..." }`.
  - Automatically links to an existing account when the provider returns a verified matching email, or creates a new user record if none exists.
  - Returns `{ token, record, meta: { id, provider, email, name, avatarUrl, isNew, rawUser } }`.

### 4. Google Authenticator / TOTP (RFC 6238)
- Pure-Rust RFC 6238 TOTP (6 digits, 30-second window, ±30s clock skew, replay protection via `last_used_step`), backed by the `_totp_secrets` system table.
- Works with **Google Authenticator**, **Authy**, **1Password**, and any standard TOTP app. No Google API keys or external registration are required—the app label shown in the authenticator comes directly from the **Issuer Name** encoded in `otpauthUrl`.
- Super Admin login (`/api/admins/*`) is separate and unaffected by auth-table `authOptions`.
- **Enrollment flow (authenticated user):**
  1. `GET /api/:authTable/totp/status` — check if TOTP is available and enabled for the current user.
  2. `POST /api/:authTable/totp/setup` — returns `{ secret, otpauthUrl, issuer, account }`. Render `otpauthUrl` as a QR code for the user to scan.
  3. `POST /api/:authTable/totp/confirm` — `{ "code": "123456" }` activates TOTP for the account.
  4. `POST /api/:authTable/totp/disable` — `{ "code": "123456" }` or `{ "password": "..." }` disables TOTP.
- **Login / MFA Step 2:**
  - `POST /api/:authTable/auth-with-totp` — `{ "identity": "...", "code": "123456" }` (standalone) or `{ "mfaId": "...", "code": "123456" }` (MFA step 2).

### 5. Multi-Factor Authentication (MFA / 2FA)
- Backed by the `_mfas` system table (default session duration `1800s`, configurable `60–7200s`).
- Requires at least **2 distinct enabled auth methods** (e.g. Password + OTP, Password + Google Authenticator/TOTP, or OAuth2 + OTP/TOTP).
- **Step 1:** Complete any enabled auth method without `mfaId`. Server responds with `401 Unauthorized` containing `{ "mfaId": "...", "expiresIn": 1800, "firstMethod": "password" }`.
- **Step 2:** Complete a **different** enabled auth method passing `{ "mfaId": "..." }` to consume the single-use MFA session and receive the JWT token.
- **Skip MFA for OAuth2 (`mfa.skipForOAuth2`):** Optional boolean (default `true`). When enabled in **Studio → Auth Methods → MFA** or via CLI (`padibase auth mfa --table users --enable --skip-for-oauth2 true`), standalone OAuth2 logins (without `mfaId`) sign in directly without requiring a second factor, while email/password logins still require MFA (e.g., OTP or TOTP). Passing an `mfaId` explicitly to `auth-with-oauth2` still completes MFA step 2 as usual.

---

## 8. 💻 Usage via PadiBase JS SDK

```javascript
import PadiBase from 'padibase';

const padi = new PadiBase('http://127.0.0.1:8085');

// 1. User login (pass { remember: false } for a 1-day session, or { remember: true } for JWT_REMEMBER_DAYS)
const authData = await padi.collection('users').authWithPassword('budi@example.com', 'SecurePassword123!', { remember: true });
console.log('Login successful! Token:', authData.token);
console.log('User profile:', authData.record);

// The token is automatically saved into padi.authStore and attached to all future requests!

// 2. Fetch current user profile:
const me = await padi.collection('users').getProfile();
console.log('My profile:', me);

// 3. Change password:
await padi.collection('users').changePassword('SecurePassword123!', 'NewPassword456!');

// 4. Logout:
padi.authStore.clear();

// 5. Discover enabled auth methods & public OAuth2 providers:
const methods = await padi.auth.listAuthMethods();

// 6. Email OTP login:
const otp = await padi.auth.requestOtp('budi@example.com');
await padi.auth.authWithOtp(otp.otpId, '123456', { remember: true });

// 7. OAuth2 login (callback exchange with PKCE):
const oauthAuth = await padi.auth.authWithOAuth2({
  provider: 'google',
  code: callbackCode,
  codeVerifier: storedPkceVerifier,
  redirectUrl: `${window.location.origin}/auth/callback`,
});
console.log('OAuth2 meta:', oauthAuth.meta);

// 8. Google Authenticator / TOTP setup & verification:
const totpStatus = await padi.auth.totpStatus();
const totpSetup = await padi.auth.totpSetup(); // Render totpSetup.otpauthUrl as QR code
await padi.auth.totpConfirm('123456');
await padi.auth.totpDisable({ code: '123456' }); // or { password: 'currentPassword' }

// 9. Two-step MFA login (Password -> TOTP or Email OTP):
try {
  await padi.auth.login('budi@example.com', 'SecurePassword123!');
} catch (err) {
  if (err.status === 401 && err.data?.mfaId) {
    await padi.auth.authWithTotp({ mfaId: err.data.mfaId, code: '123456', remember: true });
  }
}
```
