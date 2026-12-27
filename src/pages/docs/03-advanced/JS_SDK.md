# 📦 PadiBase JS/TS SDK (`padibase`) — Complete Reference & Examples

Official zero-dependency JavaScript & TypeScript SDK for **PadiBase Studio** — works in **Vue 3, React, Next.js, Nuxt, Svelte**, and **Node.js 18+**. Everything you need (every service, method list, and copy-paste example) is on this single page.

> [!IMPORTANT]
> **Missing Auth Method? Update `padibase` SDK:**
> Multi-method auth helpers (`listAuthMethods`, `requestOtp`, `authWithOtp`, `authWithOAuth2`, `totpStatus`, `totpSetup`, `totpConfirm`, `totpDisable`, `authWithTotp`, and `mfaId` support on `login`/`authWithPassword`) require the updated SDK release. If any method is missing or throws `... is not a function`, upgrade with:
> ```bash
> npm i padibase@latest
> ```
> Or fall back temporarily to `padi.get(...)` / `padi.post(...)` against the REST endpoints documented in **Authentication**.

---

## 📋 Table of Contents

1. [Installation, Client & `authStore`](#1-installation-client--authstore)
2. [Tables & Records (`padi.table(name)` / `padi.from(name)`)](#2-tables--records-paditablename--padifromname)
3. [Authentication (`padi.auth` & `padi.table(authTable)`)](#3-authentication-padiauth--paditableauthtable)
4. [Realtime SSE (`padi.realtime` & `.subscribe`)](#4-realtime-sse-padirealtime--subscribe)
5. [File Storage (`padi.storage` / `padi.files`)](#5-file-storage-padistorage--padifiles)
6. [Server-Side JS Functions, HTTP Helpers & Transactions](#6-server-side-js-functions-http-helpers--transactions)
7. [Admin, Collections, Functions & Cron Services](#7-admin-collections-functions--cron-services)
8. [Error Handling (`ClientResponseError`)](#8-error-handling-clientresponseerror)

---

## 1. Installation, Client & `authStore`

```bash
npm i padibase
```

```ts
import PadiBase from 'padibase';

export const padi = new PadiBase(
  import.meta.env?.VITE_PADIBASE_URL || 'http://127.0.0.1:8085'
);

export default padi;
```

### Global Hooks / Interceptors & `RESPONSE_FORMAT=full` Auto-Unwrap

```ts
import PadiBase from 'padibase';

export const padi = new PadiBase('http://127.0.0.1:8085', {
  unwrap: true, // default true; set false to receive raw { success, item, meta, debug }
  beforeRequest(ctx) {
    // Runs before every request across table, auth, fn, storage, and custom HTTP calls
    ctx.headers['X-Terminal-Id'] = localStorage.getItem('terminal_id') || '';
  },
  afterResponse(ctx) {
    if (import.meta.env?.DEV) {
      console.debug(`[PadiBase] ${ctx.method} ${ctx.path}`, ctx.status, ctx.debug);
    }
    // Optionally return a value to override the resolved response data
  },
  onError(ctx) {
    console.error(`[PadiBase Error] ${ctx.method} ${ctx.path}`, ctx.error);
  },
});

// Inspect metadata / debug info from the latest RESPONSE_FORMAT=full response:
const page1 = await padi.table('posts').getList(1, 20);
console.log(padi.lastMeta, padi.lastDebug);

// Override unwrap per request:
const rawEnvelope = await padi.get('/api/posts', { unwrap: false });
```

### Core Client Methods

| Method | Purpose |
|---|---|
| `new PadiBase(baseUrl?, config?)` | Initialize client instance |
| `padi.health()` | Check backend health (`GET /api/health`) |
| `padi.buildUrl(path, query?)` | Build full URL with encoded query params |
| `padi.send(path, options?)` | Low-level request with auto `Authorization: Bearer` |
| `padi.get(path, options?)` / `post` / `patch` / `put` / `delete` | Direct HTTP helpers |
| `padi.fn(name, options?)` | Call server-side JS function `/api/fn/<name>` |
| `padi.custom(path, options?)` | Alias for custom `/api/fn/<path>` or `/api/...` route |
| `padi.transaction(ops)` / `padi.batch(ops)` | Execute atomic multi-table transaction |
| `padi.sql(query, params?)` | Execute raw SQL (Admin only) |

### `padi.authStore`

| Member | Purpose |
|---|---|
| `padi.authStore.token` | Active JWT token string |
| `padi.authStore.record` | Active authenticated user/admin record |
| `padi.authStore.isValid` | `true` when token is present and not expired |
| `padi.authStore.save(token, record)` | Persist session (`localStorage` + memory fallback) |
| `padi.authStore.clear()` | Clear stored session |
| `padi.authStore.onChange(cb)` | Subscribe to auth state changes (returns unsubscribe fn) |

---

## 2. Tables & Records (`padi.table(name)` / `padi.from(name)`)

| Method | Purpose |
|---|---|
| `getList(page?, perPage?, options?)` | Paginated list `{ page, perPage, totalItems, totalPages, items }` |
| `getFullList(options?)` / `getAll(options?)` | Fetch all matching records |
| `getFirst(options?)` | Fetch first matching record |
| `getFirstListItem(filter, options?)` | Fetch first record matching filter expression |
| `getCount(options?)` | Return total matching record count |
| `getOne(id, options?)` | Fetch single record by ID |
| `create(body, options?)` | Create a record (`object` or `FormData`) |
| `createBatch(items, options?)` | Insert multiple records atomically |
| `update(id, body, options?)` | Partial update by ID |
| `delete(id, options?)` | Delete a record by ID |
| `deleteBatch(ids, options?)` | Delete multiple records by IDs |
| `export(options?)` | Export records |
| `import(items, options?)` | Import records |

```ts
const page1 = await padi.table('posts').getList(1, 20, {
  sort: '-created',
  filter: 'is_published = true',
});

const all = await padi.table('posts').getFullList({ sort: '-created' });
const latest = await padi.table('posts').getFirst({ sort: '-created' });
const one = await padi.table('posts').getFirstListItem('slug = "hello-world"');
const total = await padi.table('posts').getCount({ filter: 'is_published = true' });
const post = await padi.table('posts').getOne('RECORD_ID');

const created = await padi.table('posts').create({ title: 'Hello', is_published: true });
const updated = await padi.table('posts').update(created.id, { title: 'Updated' });
await padi.table('posts').delete(created.id);

const batch = await padi.table('tags').createBatch([{ name: 'rust' }, { name: 'vue' }]);
await padi.table('tags').deleteBatch(batch.map((t) => t.id));
```

---

## 3. Authentication (`padi.auth` & `padi.table(authTable)`)

Every auth method below works on **`padi.auth`** (default `users` table, `/api/auth/*`) **and** on **`padi.table('<authTable>')`** (any custom auth table, `/api/<table>/*`).

| Method (`padi.auth.*` / `padi.table(t).*`) | Endpoint | Auto-saves `authStore` |
|---|---|---|
| `login` / `authWithPassword(identity, password, { remember?, mfaId? })` | `POST .../login` | Yes |
| `register(data)` | `POST .../register` | Yes (if token returned) |
| `getProfile()` | `GET .../me` | No |
| `updateProfile(data)` | `PATCH .../me` | Yes (updates record) |
| `refresh` / `authRefresh()` | `POST .../refresh` | Yes |
| `changePassword(oldPassword, newPassword, confirm?)` | `POST .../change-password` | No |
| `requestPasswordReset(email)` | `POST .../forgot-password` | No |
| `confirmPasswordReset(token, password, confirm?)` | `POST .../reset-password` | No |
| `requestVerification(email)` | `POST .../request-verification` | No |
| `confirmVerification(token)` | `POST .../confirm-verification` | No |
| `logout()` | `POST .../logout` | Clears store |
| `listAuthMethods()` | `GET .../methods` / `auth-methods` | No |
| `requestOtp(email)` | `POST .../request-otp` | No |
| `authWithOtp(otpId, code, { remember?, mfaId? })` | `POST .../auth-with-otp` | Yes |
| `authWithOAuth2({ provider, code, redirectUrl, codeVerifier?, createData?, remember?, mfaId? })` | `POST .../auth-with-oauth2` | Yes |
| `totpStatus()` | `GET .../totp/status` | No |
| `totpSetup()` | `POST .../totp/setup` | No |
| `totpConfirm(code)` | `POST .../totp/confirm` | No |
| `totpDisable({ code?, password? })` | `POST .../totp/disable` | No |
| `authWithTotp({ code, identity?, email?, mfaId?, remember? })` | `POST .../auth-with-totp` | Yes |

### Examples

```ts
// A. Password login, register, profile & lifecycle
await padi.auth.login('user@example.com', 'password123', { remember: true });
await padi.table('customers').authWithPassword('user@example.com', 'password123');
await padi.auth.register({
  email: 'new@example.com',
  username: 'newuser',
  name: 'New User',
  password: 'password123',
  passwordConfirm: 'password123',
});
const me = await padi.auth.getProfile();
await padi.auth.updateProfile({ name: 'Updated Name' });
await padi.auth.changePassword('oldPass', 'newPass', 'newPass');
await padi.auth.requestPasswordReset('user@example.com');
await padi.auth.confirmPasswordReset('RESET_TOKEN', 'newPass', 'newPass');
await padi.auth.requestVerification('user@example.com');
await padi.auth.confirmVerification('VERIFY_TOKEN');
await padi.auth.refresh();
await padi.auth.logout();

// Reactive listener
const unsub = padi.authStore.onChange((token, record) => {
  console.log('Auth changed:', Boolean(token), record);
});

// B. Discover enabled methods & public OAuth2 providers (never exposes clientSecret)
const methods = await padi.auth.listAuthMethods();

// C. Email OTP
const otpReq = await padi.auth.requestOtp('user@example.com');
await padi.auth.authWithOtp(otpReq.otpId, '123456', { remember: true });

// D. OAuth2 (after redirect & callback receiving ?code=...&state=...)
const oauthRes = await padi.auth.authWithOAuth2({
  provider: 'google',
  code: callbackCode,
  codeVerifier: storedPkceVerifier,
  redirectUrl: `${window.location.origin}/auth/callback`,
  remember: true,
});
console.log(oauthRes.meta?.provider, oauthRes.meta?.isNew);

// E. Google Authenticator / TOTP (RFC 6238)
const status = await padi.auth.totpStatus(); // { available, enabled }
const setup = await padi.auth.totpSetup();   // Render setup.otpauthUrl as QR code
await padi.auth.totpConfirm('123456');
await padi.auth.totpDisable({ code: '123456' }); // or { password: 'currentPassword' }
await padi.auth.authWithTotp({ identity: 'user@example.com', code: '123456' });

// F. Two-step MFA (`401` + `mfaId` -> second distinct method)
try {
  await padi.auth.login('user@example.com', 'password123', { remember: true });
} catch (err: any) {
  if (err.status === 401 && err.data?.mfaId) {
    const mfaId = err.data.mfaId;
    await padi.auth.authWithTotp({ mfaId, code: '123456', remember: true });
    // Or Email OTP:
    // const otp = await padi.auth.requestOtp('user@example.com');
    // await padi.auth.authWithOtp(otp.otpId, '123456', { mfaId, remember: true });
  } else {
    throw err;
  }
}
```

---

## 4. Realtime SSE (`padi.realtime` & `.subscribe`)

| Method | Purpose |
|---|---|
| `padi.table(name).subscribe(topic, cb)` | Subscribe to `'*'` or a specific record ID |
| `padi.realtime.unsubscribe(topic?, cb?)` | Unsubscribe topic/listener |
| `padi.realtime.unsubscribeByPrefix(prefix)` | Unsubscribe all topics matching prefix |
| `padi.realtime.isConnected()` | Check SSE connection state |
| `padi.realtime.connect()` / `disconnect()` | Manually connect or disconnect |
| `padi.realtime.onResync(cb)` | Register callback invoked after SSE reconnect |

```ts
const unsubscribe = await padi.table('posts').subscribe('*', (e) => {
  console.log(e.action, e.record); // 'create' | 'update' | 'delete'
});
const stopResync = padi.realtime.onResync(() => padi.table('posts').getList(1, 20));

await unsubscribe();
stopResync();
```

---

## 5. File Storage (`padi.storage` / `padi.files`)

| Method | Purpose |
|---|---|
| `upload(bucket, fileOrFormData, options?)` | Upload file to storage bucket |
| `getUrl(bucket, filename?, query?)` | Build public or `?download=1` file URL |
| `delete(bucket, filename, options?)` | Delete file from bucket |
| `list(bucket?, search?, options?)` | List buckets and stored files |

```ts
const uploaded = await padi.storage.upload('avatars', fileInput.files[0]);
await padi.table('users').update(userId, { avatar_url: uploaded.url });

const viewUrl = padi.storage.getUrl('avatars', 'avatar.png');
const downloadUrl = padi.storage.getUrl('avatars/avatar.png', { download: 1 });
const files = await padi.storage.list('avatars');
await padi.storage.delete('avatars', 'avatar.png');
```

---

## 6. Server-Side JS Functions, HTTP Helpers & Transactions

```ts
// Call custom JS function in padi_functions/
const checkout = await padi.fn('checkout', {
  method: 'POST',
  body: { items: [{ item_id: 'itm_1', quantity: 2 }] },
});

// Alias for /api/fn/path or direct /api/* route
const stats = await padi.custom('reports/monthly');

// Direct HTTP helpers
const health = await padi.health();
const raw = await padi.get('/api/health');

// Atomic multi-table transaction
await padi.transaction([
  { action: 'create', table: 'orders', data: { total: 50000 } },
  { action: 'update', table: 'inventory', id: 'itm_1', data: { qty: 9 } },
]);
```

---

## 7. Admin, Collections, Functions & Cron Services

*(Require Super Admin token from `padi.admins.authWithPassword`.)*

| Service | Methods |
|---|---|
| `padi.admins` | `hasAdmins()`, `authWithPassword(email, password, opts?)`, `list()`, `create(email, password)`, `delete(id)`, `getSettings()`, `updateSettings(settings)`, `testEmail(to)` |
| `padi.collections` | `getList()`, `getAll()`, `getOne(nameOrId)`, `create(data)`, `update(nameOrId, data)`, `rename(nameOrId, newName)`, `delete(nameOrId)`, `sync()`, `import(collections)` |
| `padi.functions` | `list()`, `get(name)`, `save(name, code)`, `delete(name)`, `syncTypes()` |
| `padi.cron` | `list()`, `create(data)`, `update(id, data)`, `delete(id)`, `run(id)` |

```ts
await padi.admins.authWithPassword('admin@example.com', 'adminPassword');
const tables = await padi.collections.getAll();
const jobs = await padi.cron.list();
await padi.functions.syncTypes();
```

---

## 8. Error Handling (`ClientResponseError`)

Non-2xx responses throw a `ClientResponseError` with `status`, `message`, and `data`:

```ts
try {
  await padi.table('posts').create({ title: '' });
} catch (err: any) {
  console.error(err.status, err.message, err.data);
}
```
