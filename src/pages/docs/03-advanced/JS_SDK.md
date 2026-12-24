# 📦 PadiBase JS/TS SDK (`padibase`)

The official zero-dependency JavaScript & TypeScript SDK for **PadiBase Studio** — works seamlessly in **Vue 3, React, Next.js, Nuxt, Svelte**, and **Node.js 18+**.

---

## 📋 Table of Contents

1. [Installation & Singleton Setup](#1-installation--singleton-setup)
2. [Tables & Records CRUD](#2-tables--records-crud)
3. [Authentication (Password, OTP, OAuth2, TOTP & MFA)](#3-authentication-password-otp-oauth2-totp--mfa)
4. [Realtime SSE Subscriptions](#4-realtime-sse-subscriptions)
5. [File Storage & Uploads](#5-file-storage--uploads)
6. [Server-Side JS Functions, HTTP Helpers & Transactions](#6-server-side-js-functions-http-helpers--transactions)
7. [Error Handling (`ClientResponseError`)](#7-error-handling-clientresponseerror)

---

## 1. Installation & Singleton Setup

```bash
npm i padibase
```

Create a shared client instance (e.g. `src/lib/padi.ts`):

```ts
import PadiBase from 'padibase';

export const padi = new PadiBase(
  import.meta.env?.VITE_PADIBASE_URL || 'http://127.0.0.1:8085'
);

export default padi;
```

- Persists JWT tokens and user records automatically in `localStorage` via `padi.authStore` (with in-memory fallback for SSR / Node.js).
- Automatically attaches `Authorization: Bearer <token>` on authenticated requests.

---

## 2. Tables & Records CRUD

Use `padi.table(name)` (alias: `padi.from(name)`):

```ts
// Paginated list
const page1 = await padi.table('posts').getList(1, 20, {
  sort: '-created',
  filter: 'is_published = true',
});

// Fetch all records without pagination
const all = await padi.table('posts').getFullList({ sort: '-created' });

// First matching record & count
const latest = await padi.table('posts').getFirst({ sort: '-created' });
const total = await padi.table('posts').getCount({ filter: 'is_published = true' });

// Single record by ID
const post = await padi.table('posts').getOne('RECORD_ID');

// Create, Update, Delete
const created = await padi.table('posts').create({ title: 'Hello', is_published: true });
const updated = await padi.table('posts').update(created.id, { title: 'Updated' });
await padi.table('posts').delete(created.id);

// Batch Create & Batch Delete
const batch = await padi.table('tags').createBatch([{ name: 'rust' }, { name: 'vue' }]);
await padi.table('tags').deleteBatch(batch.map((t) => t.id));
```

---

## 3. Authentication (Password, OTP, OAuth2, TOTP & MFA)

Use `padi.auth` for the default `users` table (`/api/auth/*`), or `padi.table('<authTable>')` for any custom auth table (e.g., `customers`, `members`).

### A. Identity/Password, Register & Profile

```ts
// Login (`remember`: false = 1d, true = JWT_REMEMBER_DAYS/30d, omitted = JWT_EXPIRY_DAYS/14d)
const authData = await padi.auth.login('user@example.com', 'password123', { remember: true });

// Custom auth table
await padi.table('customers').authWithPassword('user@example.com', 'password123', { remember: true });

// Register
await padi.auth.register({
  email: 'new@example.com',
  username: 'newuser',
  name: 'New User',
  password: 'password123',
  passwordConfirm: 'password123',
});

// Session & Profile
console.log(padi.authStore.isValid, padi.authStore.record);
const me = await padi.auth.getProfile();
await padi.auth.updateProfile({ name: 'Updated Name' });

// Change / Reset Password & Email Verification
await padi.auth.changePassword('oldPassword123', 'newPassword456', 'newPassword456');
await padi.auth.requestPasswordReset('user@example.com');
await padi.auth.confirmPasswordReset('RESET_TOKEN', 'newPassword456', 'newPassword456');
await padi.auth.requestVerification('user@example.com');
await padi.auth.confirmVerification('VERIFY_TOKEN');

// Refresh token & Logout
await padi.auth.refresh();
await padi.auth.logout();

// Reactive auth state listener
const unsub = padi.authStore.onChange((token, record) => {
  console.log('Auth changed:', Boolean(token), record);
});
```

### B. Discover Enabled Auth Methods

```ts
// Returns enabled methods & public OAuth2 providers (never exposes clientSecret)
const methods = await padi.auth.listAuthMethods();
// or table-scoped:
const customerMethods = await padi.table('customers').listAuthMethods();
```

### C. Email One-Time Password (OTP)

```ts
// 1. Request 4-8 digit OTP sent via SMTP
const otp = await padi.auth.requestOtp('user@example.com');

// 2. Verify OTP (auto-saves token & record to padi.authStore)
const authRes = await padi.auth.authWithOtp(otp.otpId, '123456', { remember: true });
```

### D. OAuth2 Social Login (with PKCE)

```ts
// After redirecting the user to provider.authUrl and receiving ?code=...&state=...
const authRes = await padi.auth.authWithOAuth2({
  provider: 'google', // or 'github', 'discord', etc.
  code: callbackCode,
  codeVerifier: storedPkceVerifier,
  redirectUrl: `${window.location.origin}/auth/callback`,
  remember: true,
});

console.log(authRes.meta?.provider, authRes.meta?.isNew);
```

### E. Google Authenticator / TOTP (RFC 6238)

```ts
// 1. Check enrollment status (authenticated user)
const status = await padi.auth.totpStatus(); // { available, enabled }

// 2. Start enrollment -> render `setup.otpauthUrl` as a QR code for Google Authenticator
const setup = await padi.auth.totpSetup();
console.log(setup.secret, setup.otpauthUrl);

// 3. Confirm with the first 6-digit code shown in the authenticator app
await padi.auth.totpConfirm('123456');

// 4. Disable later (requires current TOTP code OR account password)
await padi.auth.totpDisable({ code: '123456' });
// or: await padi.auth.totpDisable({ password: 'currentPassword' });

// 5. Standalone TOTP login (when MFA is off)
await padi.auth.authWithTotp({
  identity: 'user@example.com',
  code: '123456',
  remember: true,
});
```

### F. Two-Step MFA / 2FA (`mfaId`)

When MFA is enabled on the auth table, completing factor 1 throws a `401` `ClientResponseError` containing `err.data.mfaId`. Submit a **different** enabled method with that `mfaId`:

```ts
try {
  await padi.auth.login('user@example.com', 'password123', { remember: true });
} catch (err: any) {
  if (err.status === 401 && err.data?.mfaId) {
    const mfaId = err.data.mfaId;

    // Option 1: Complete step 2 with Google Authenticator / TOTP
    await padi.auth.authWithTotp({ mfaId, code: '123456', remember: true });

    // Option 2: Complete step 2 with Email OTP
    // const otp = await padi.auth.requestOtp('user@example.com');
    // await padi.auth.authWithOtp(otp.otpId, '123456', { mfaId, remember: true });
  } else {
    throw err;
  }
}
```

> **Note:** Every auth method above is also available on `padi.table('<authTable>')` (e.g., `padi.table('customers').authWithOAuth2(...)`, `padi.table('customers').totpSetup()`, `padi.table('customers').authWithTotp(...)`).

---

## 4. Realtime SSE Subscriptions

```ts
// Subscribe to all events on a table ('*' or specific record ID)
const unsubscribe = await padi.table('posts').subscribe('*', (e) => {
  console.log(e.action, e.record); // 'create' | 'update' | 'delete'
});

// Clean up when unmounting
await unsubscribe();
```

---

## 5. File Storage & Uploads

```ts
// Upload a file to a storage bucket
const uploaded = await padi.storage.upload('avatars', fileInput.files[0]);

// Store the returned URL in any TEXT column
await padi.table('users').update(userId, { avatar_url: uploaded.url });

// Build public or force-download URL
const viewUrl = padi.storage.getUrl('avatars', 'avatar.png');
const downloadUrl = padi.storage.getUrl('avatars/avatar.png', { download: 1 });

// Delete file from bucket
await padi.storage.delete('avatars', 'avatar.png');
```

---

## 6. Server-Side JS Functions, HTTP Helpers & Transactions

```ts
// Call a custom JS function in padi_functions/
const checkout = await padi.fn('checkout', {
  method: 'POST',
  body: { items: [{ item_id: 'itm_1', quantity: 2 }] },
});

// Alias: padi.custom('path') calls /api/fn/path (or direct URL if starting with /api/)
const stats = await padi.custom('reports/monthly');

// Direct HTTP helpers
const health = await padi.get('/api/health');

// Atomic multi-table transaction
await padi.transaction([
  { action: 'create', table: 'orders', data: { total: 50000 } },
  { action: 'update', table: 'inventory', id: 'itm_1', data: { qty: 9 } },
]);
```

---

## 7. Error Handling (`ClientResponseError`)

Non-2xx responses throw a `ClientResponseError` with `status`, `message`, and `data`:

```ts
try {
  await padi.table('posts').create({ title: '' });
} catch (err: any) {
  console.error(err.status, err.message, err.data);
}
```
