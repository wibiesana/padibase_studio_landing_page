# 📜 PadiBase Studio Changelog

All notable changes to **PadiBase Studio** and the **PadiBase JS/TS SDK** are documented in this file.

---

## [0.1.3] - 2026-12-19

### 🔗 Physical Foreign Key Introspection on Sync

- **Automatic Foreign Key Detection (`src/core/db.rs`)**: Added `introspect_physical_foreign_keys()` to read physical database foreign key constraints during `sync_existing_tables()` across **MySQL/MariaDB** (`INFORMATION_SCHEMA.KEY_COLUMN_USAGE`), **PostgreSQL** (`information_schema`), and **SQLite** (`PRAGMA foreign_key_list`).
- **Auto-Populate Relation Metadata**: Added `apply_fk_to_schema_field()` to mark detected FK columns as `FieldType::Relation` with `options.targetTable`, `options.targetField`, and `options.sqlType = "FOREIGN KEY"` for both existing and newly synced tables, and invalidate the schema cache when updated.

### 🛠️ Studio UI Refactor (`collection` → `table`) & Fixes

- **Consistent `table` Naming Across Frontend (`ui/src/`)**: Renamed `useCollectionsStore` → `useTablesStore`, `sanitizeCollectionPayload` → `sanitizeTablePayload`, `collections` → `tables`, `activeCollection` → `activeTable`, `fetchCollections` → `fetchTables`, `selectCollection` → `selectTable`, `saveCollectionSchema` → `saveTableSchema`, `patchCollection` → `patchTable`, and `deleteCollection` → `deleteTable` across 12 UI files, plus `ApiExportModal` prop `activeCollection` / `:active-collection` → `activeTable` / `:active-table`.
- **Centralized Relation Normalization (`ui/src/stores/table.js`)**: Normalized legacy relation keys (`target_table`, `collectionId`, `collection_id`) into `options.targetTable` (and `targetField`) on load and stripped legacy keys on read/save.
- **Table Structure Relation Display (`ui/src/pages/table/_structure.vue`)**: Added case-insensitive name/ID target table resolution, `target_field` fallback, a `(not found)` dropdown fallback when a referenced table is missing from `store.tables`, and `{ immediate: true }` on the `props.modelValue` watcher for reliable async modal initialization.
- **Refined Sidebar Glass Effect (`ui/src/layouts/MainLayout.vue`)**: Increased sidebar background opacity (`0.94`/`0.97` default, `0.95`/`0.98` on desktop hover) and reduced blur/saturation (`blur(12px) saturate(120%)`) for better menu readability.

---

## [0.1.2] - 2026-12-17

### 📦 Storage Optimization & Bucket-First Architecture

- **Server-Side Pagination & Bucket-Scoped Scan (`GET /api/storage`)**: Added `page`, `limit` (default `60`, max `500`), and `type` (`image`, `pdf`, `media`, `other`, `all`) query parameters. `list_storage` now scans only the selected bucket directory (or S3 `prefix`) and evaluates search/type filters before calling local `metadata()` syscalls, returning `filtered_total`, `page`, `limit`, and `total_pages`.
- **Pure Bucket Storage (Removed Record-Bound File Routes)**: Removed legacy `/api/files/{collection}/{record_id}` and `/api/files/{collection}/{record_id}/{filename}` endpoints (`get_file`, `upload_file`, `delete_file`) as well as the `RECORD ID` column from the Storage UI; all uploads now target Storage Buckets (`/api/storage/{bucket}/{filename}`).
- **Lazy Thumbnails & Auto-WebP Upload**: Added `loading="lazy" decoding="async"` on Storage table/grid thumbnails, a pagination bar, and optional client-side raster image (`PNG`/`JPG`/`BMP`) optimization to **WebP** (max `2048px`, `0.85` quality) prior to upload.

### 🎨 Studio UI Redesign, Glass Sidebar & Mobile Responsiveness

- **PadiBase Brand Theme & Favicon**: Updated `new_ui` color palette to **Midnight Navy + Padi Gold + Electric Cyan** matching the new PadiBase logo and favicon, including dark-mode `.button.is-*.is-light` variations and high-contrast code/editor text.
- **Glassmorphism Hover Sidebar**: Replaced the top navigation bar with a collapsible `62px` → `244px` hover-to-open glass sidebar (`backdrop-filter: blur(24px) saturate(185%)`) and a slim glass topbar.
- **Responsive Drawers, Modals & Smooth Scroll**: Added mobile-responsive horizontal tab strips for split-pane drawers (`ApiEndpointsDrawer`, Storage API Docs/Preview), fixed flex wrapping on page headers, fixed inherited text color in nested `.padi-inline-menu` popups, and added smooth scroll-to-top when switching tabs.
- **Backup & Restore Docs**: Added SQLite vs MySQL/MariaDB/PostgreSQL backup & restore best practices to `PRODUCTION.md`, `MULTI_DATABASE.md`, and the Studio Quick Guide modal.

### ⚡ Realtime SSE Performance & Lag Reduction

- **Zero-Copy Broadcast & Pre-Serialization (`RealtimeEvent`)**: `RealtimeHub` now serializes each mutation payload **once** into a shared `Arc<str>` (`RealtimeEvent`) and distributes `Arc<RealtimeEvent>` across all local SSE subscribers without cloning `serde_json::Value` or re-serializing JSON per connection.
- **No-Subscriber Short-Circuit**: `RealtimeHub::broadcast` returns immediately when no local SSE subscribers or Redis Pub/Sub are active, and uses `RedisRealtimeEnvelopeRef` to avoid cloning payloads when publishing to Redis.
- **Configurable Broadcast Buffer (`REALTIME_CHANNEL_CAPACITY`)**: increased default broadcast channel capacity from `1024` to `4096` (configurable via `.env`, clamped to `256..=65536`) to prevent slow-consumer `lagged` drops under bursty writes.
- **Redis Pub/Sub Pipelining & Faster Reconnect**: `redis_publisher_loop` batches up to 64 queued `PUBLISH` commands into a single write/flush pipeline, while `redis_subscriber_loop` uses bounded exponential reconnect backoff (`500ms` → `3000ms`) and skips allocation when there are no local subscribers.
- **Server-Side Table Filtering & Fast-Path Auth on `GET /api/realtime`**:
  - Added optional `?tables=orders,messages` / `?table=orders` query filters to drop unrelated table events before collection lookup or permission checks.
  - Added admin fast-path (skips collection lookup and `check_permission`) and synchronous `db.get_cached_collection(...)` fast-path for non-admin subscribers.
  - Added `Cache-Control: no-cache, no-transform` and `X-Accel-Buffering: no` response headers to prevent proxy/CDN buffering.

### 🛠️ Studio UI, CLI Self-Updater & AI Context

- **CLI Self-Updater (`padiBase update`)**: Added `padiBase update` (with `--check` and `--force` flags) to check GitHub Releases (`wibiesana/PadiBase`), download the matching OS/architecture release archive or binary, create an automatic backup of the current executable (e.g. `padiBase.v0.1.1.bak.exe`), and extract/replace the binary safely.
- **Unified Visual Rule Builder & Single-Source RBAC Presets**: Extracted `VisualRuleBuilderModal.vue` and `accessRulePresets.js` as a single source of truth shared by both **Table Access Rules** (`ApiEndpointsDrawer`) and **API Functions** (`_functionEditor`), ensuring identical generated expressions (`public`, `@request.auth.id != ""`, `@request.auth.id != "" && created_by = @request.auth.id`, `@request.auth.role = "..."`), searchable Field & Value dropdowns, and responsive 3-column / 4-column CSS grids.
- **Removed Realtime Monitor Page**: removed the **Realtime Monitor** sidebar item, `/realtime` and `/logs` routes, and `pages/realtime/IndexPage.vue` from PadiBase Studio (`/_padibase/`). Backend `/api/realtime` SSE and per-table realtime toggles remain intact.
- **Standard Agent Skill Structure (`.agents/skills/padibase/SKILL.md`)**: `sync_ai_context` now generates PadiBase's auto-generated docs (`SKILL.md` with YAML frontmatter + `tables.md`, `api-list.md`, `auth-api.md`, `migrations.md`, `js-examples.md`, `js-sdk.md`, `roles.md`, `security-and-performance.md`, `reverse-proxy.md`) inside `.agents/skills/padibase/` and cleans up legacy flat `.agents/*.md` files so Antigravity and other Agent Skills-compatible tools auto-discover them.

### ⚙️ New Environment Variables

| Variable                    | Default | Purpose                                                      |
| --------------------------- | ------- | ------------------------------------------------------------ |
| `REALTIME_CHANNEL_CAPACITY` | `4096`  | In-memory Realtime SSE broadcast buffer size (`256..=65536`) |
| `REALTIME_MAX_CONNECTIONS`  | `1000`  | Maximum concurrent `/api/realtime` SSE connections           |

---

## [0.1.1] - 2026-12-13

### 🔒 Security Hardening

#### Client IP Resolution & Admin Access Guard

- **Spoof-Proof Client IP (`resolve_client_ip`)**: Rate limiter and `ADMIN_ALLOWED_IPS` now share a single resolver. `X-Forwarded-For` is read from the **right** (entries appended by your own proxies) instead of the left-most, client-controlled entry, so attackers can no longer bypass login rate limits or the admin IP allowlist by rotating the header. Forwarding headers are only honoured behind `TRUST_PROXY=true` or a loopback peer.
- **`TRUST_PROXY_HOPS`** (default `1`): number of trusted proxies in front of PadiBase (e.g. `2` for Cloudflare → nginx).
- **Fail-Closed Admin Allowlist**: when `ADMIN_ALLOWED_IPS` is set and the client IP cannot be determined, the request is rejected with `403` instead of being allowed through.
- **Complete Admin Route Coverage**: `ADMIN_ALLOWED_IPS` now also guards `/api/sql/*` (`/api/sql/query`, `/api/sql/execute`) and the per-collection `…/api-collection` / `…/export-api-collection` export routes.

#### Authentication & Account Safety

- **No Secrets in API Responses**: password-reset and e-mail-verification tokens are echoed back in responses only for local development (`APP_ENV` ≠ production **and** `APP_HOST` bound to loopback). Public deployments deliver them by e-mail only, preventing account takeover on servers left in `development` mode.
- **Verification Tokens Are Not Sessions**: JWTs with role `verification` (the e-mailed link) are rejected as Bearer / `?token=` credentials on every API route.
- **Anti-Enumeration**: `forgot-password` and `request-verification` return the same generic message for unknown accounts in production.
- **Login/Reset Identity Priority**: an exact e-mail match always wins over a `username` match, so nobody can lock out or hijack an address by registering it as their username.
- **Reset Token Validation**: tokens must be alphanumeric (≤ 128 chars), keeping LIKE wildcards out of the lookup pattern.
- **Immediate Admin Revocation**: deleting a superuser now immediately invalidates `SESSION_CACHE` so the deleted admin's token stops working right away instead of waiting for the 15s cache TTL.
- **Remember Me & Configurable Session Lifetimes**:
  - `POST /api/admins/auth-with-password` and `POST /api/{collection}/auth-with-password` (and `/login`) now accept optional `remember?: boolean`: `false` issues a short **1-day** session, `true` issues `JWT_REMEMBER_DAYS` (default **30 days** for users, `ADMIN_JWT_EXPIRY_DAYS` for admins), and omitted uses `JWT_EXPIRY_DAYS` (default **14 days**) / `ADMIN_JWT_EXPIRY_DAYS` (default **7 days**).
  - Token refresh (`auth-refresh`) and `change-password` now preserve the original session's duration so a non-remembered 1-day session is never silently extended to 14/30 days.
  - Added **Remember me** checkbox to the PadiBase Studio sign-in page (`/_padibase/`); unchecked sessions store tokens in `sessionStorage` only instead of `localStorage`.
  - Added `remember?: boolean` option to `padi.auth.login(...)`, `padi.admins.authWithPassword(...)`, and `padi.table(...).authWithPassword(...)` in `padi_js_sdk` (`AuthService`, `AdminService`, `RecordService`).

#### Backups, Storage & Cron

- **Backups Never Silently Truncate**: MySQL/MariaDB/PostgreSQL JSON dumps now abort with `500` (naming the failing table, temp file removed) when listing collections or fetching a chunk fails, instead of producing an incomplete "successful" backup.
- **Safer File Replacement**: when an upload replaces or clears an existing attachment (via `/api/files/*` or multipart record `PATCH`/`PUT`), the old file is deleted only **after** the record update succeeds (local & S3), and local upload errors are no longer silently ignored.
- **Optional Storage Quota (`STORAGE_MAX_TOTAL_MB`)**: default `0` (unlimited). When set, local uploads (bucket, `/api/files/*`, and multipart record create/update) are rejected with `507 Insufficient Storage` once the quota is reached.
- **Cron Reliability**: corrupt `cron_jobs` JSON now raises an error instead of being treated as "no jobs" (which wiped all jobs on the next save); a job still running on the node is skipped instead of piling up every minute; multi-statement SQL jobs are split with quote-awareness (semicolons inside string literals no longer break statements).

### ⚡ Performance & Stability

- **Bounded `ctx.http` Responses**: server-side JS `fetch`/`ctx.http` responses are capped at **5 MiB** (checked via `Content-Length` and while streaming) so large downloads cannot exhaust host RAM.
- **Bounded Redis Realtime Queue**: cross-node Realtime publishing uses a bounded channel (10 000 events); events are dropped instead of growing memory when Redis is slow or unreachable. Local SSE delivery is unaffected.

### ⚙️ New / Updated Environment Variables

| Variable                | Default | Purpose                                                           |
| ----------------------- | ------- | ----------------------------------------------------------------- |
| `TRUST_PROXY_HOPS`      | `1`     | Trusted reverse-proxy hops for `X-Forwarded-For`                  |
| `STORAGE_MAX_TOTAL_MB`  | `0`     | Total local storage quota (0 = unlimited)                         |
| `JWT_EXPIRY_DAYS`       | `14`    | Default user session lifetime (days)                              |
| `JWT_REMEMBER_DAYS`     | `30`    | User session lifetime when `remember: true` (days)                |
| `ADMIN_JWT_EXPIRY_DAYS` | `7`     | Superuser session lifetime when `remember` is true/omitted (days) |

> **Upgrade notes**: behind nginx, make sure the proxy _appends_ to `X-Forwarded-For` (`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`). Local development with `APP_HOST=0.0.0.0` no longer returns `reset_token` / verification `token` in responses — use `127.0.0.1` or read the e-mail.

### 🌐 Public SPA & Static Site Hosting (`padi_public`)

- **Env-Controlled Public Hosting (`PADI_PUBLIC_ENABLED` & `PADI_PUBLIC_DIR`)**:
  - Added `PADI_PUBLIC_ENABLED` (default `false`) and `PADI_PUBLIC_DIR` (default `./padi_public`) in `.env` to host a built SPA or static website directly at `/`, and exposed both in `runtime_env` via `GET /api/settings`.
- **First-Run Console Setup & Lightweight "Under Development" Page**:
  - Added `PADI_PUBLIC_ENABLED` and `PADI_PUBLIC_DIR` prompts to the first-run interactive console setup wizard (`padiBase init` / initial `padiBase serve` without `.env`), and logged `public: on/off` plus the active public URL and directory on startup.
  - When `PADI_PUBLIC_ENABLED=true`, PadiBase automatically initializes `PADI_PUBLIC_DIR` with a lightweight default _"Under Development"_ `index.html` if `index.html` does not already exist (without overwriting existing files).
- **High-Throughput Static & SPA Serving (`serve_padi_public`)**:
  - Serves static files via `ReaderStream` with `Content-Length`, `GET`/`HEAD`-only enforcement (bodyless `HEAD` responses), proxy/CDN-compatible `ETag` / `304 Not Modified` (including weak `W/` and multi-ETag matching), `text/html; charset=utf-8`, `Cache-Control` (`must-revalidate` for HTML, `immutable` for `assets/`, `_app/`, and `.woff`/`.woff2`), path traversal & dotfile protection, and SPA fallback to `index.html` for non-asset routes.
  - Serves `/favicon.ico` and `/favicon.svg` from `padi_public` when enabled and present, falling back to the Admin UI favicon.
- **Explicit Admin Routing & API Isolation**:
  - Removed automatic `/` redirect to `/_padibase/`; when `PADI_PUBLIC_ENABLED=false` (or `index.html` is absent), `/` returns `404 Not Found` and `/_padibase/` is only accessible when explicitly visited.
  - Updated `is_admin_ui_route` so `ADMIN_UI_ENABLED=false` and `ADMIN_ALLOWED_IPS` only guard `/_padibase` and `/dashboard`, not `/`.
  - Bypassed API rate-limiter and session checks in `padi_response_middleware` for non-API/static routes so SPA asset traffic does not contend with `/api/*`.

### 🛡️ Studio & API Improvements

- **Superuser Password Management in Studio UI**:
  - Added a dedicated **Change Password** button and modal dialog in **Settings → Admin Accounts** (`/_padibase/`) to update any superuser's password and rotate their `tokenKey`.
- **Streamlined API Root (`GET /api/`)**:
  - Simplified `/api/` to return concise service metadata (`name` from `APP_NAME`, `description`, `version`, `status`, `app_env`, `is_production`) without exposing internal endpoint maps or database driver details.

---

## [0.1.0] - 2026-12-09

### 🚀 Initial Release — PadiBase BaaS Engine in Rust, Studio UI & JS SDK

#### ⚙️ Core BaaS Engine & Multi-Database

- Single executable binary powered by **Axum 0.8**, **Tokio**, **SQLx 0.8**, and **`rust-embed`**.
- **Multi-Database Driver Support**: Embedded **SQLite (WAL Mode)**, **MySQL**, **MariaDB**, and **PostgreSQL**.
- **Argon2id + JWT Authentication**: Protected Admin Gateway, Superuser creation wizard, and complete user auth flows.
- **Realtime SSE Broadcaster**: Live `/api/realtime` streaming on record creations, updates, and deletions.
- **Online Atomic SQLite Backups**: Snapshot creation (`VACUUM INTO`), download, upload, and 1-click restore.
- **1-Click Postman v2.1.0 Exporter**: CLI (`padiBase api-collection --force`) and Dashboard JSON exporter.

#### ⚡ Server-Side JS Functions & Route Overrides (`/api/fn/*`)

- Embedded pure-Rust JavaScript engine with **in-memory source cache**, **pre-compiled JS worker pool**, and automatic **hot-reload** from `./padi_functions/*.js` without recompiling the binary.
- Full `ctx` API: `ctx.db.query`, `ctx.db.queryOne`, `ctx.db.execute`, `ctx.db.paginate` / `tx.paginate`, atomic `ctx.db.transaction`, `ctx.http`, `ctx.crypto` (`hmacSha256`, `sha256`, `uuid`), `ctx.env`, `ctx.auth`, `ctx.log`, `ctx.json`, and `ctx.error`.
- **Route Overrides (`config.route` & `req.params`)**: Expose custom routes or override built-in collection endpoints (e.g. `route: "/api/orders/:id"` or `route: "/api/collections/orders/records"`), supporting multi-line/single-line `export const config = { ... }` and `// @route` / `// @description` directives.
- **Active Record Auto-Realtime SSE**: `ctx.collection(name).create / update / save / delete` automatically broadcasts `RealtimeMessage` events when `realtime` is enabled (queuing inside `ctx.db.transaction(...)` until commit).
- **AI-Ready Context**: Auto-generates `padi_functions/padibase.d.ts` and `padi_functions/AGENTS.md` on startup and schema changes, plus **Copy AI Prompt**, **Path Params (`req.params`)** in the Live Test Runner, and 1-click **Create JS Function** conversion from Visual Query Builder.

#### 🛠️ PadiBase Studio (`/_padibase/`)

- **Visual SQL Query Builder & Advanced Aggregate Engine**: Interactive SQL designer (`SELECT`, `SELECT DISTINCT`, `INSERT`, `UPDATE`, `DELETE`, `COUNT`), **1-Click Auto-Detect Relations**, **Nested JSON Object Relations (`JSON_OBJECT`)** vs **Flat Columns**, full aggregate suite (`COUNT`, `SUM`, `COALESCE`, `AVG`, `ROUND`, `MIN`, `MAX`, `GROUP_CONCAT`, `GROUP BY`, `HAVING`), and **Multi-Table Atomic Transactions** (`:last_insert_id`).
- **Unified Custom API (`SQL & JS`)**: Consolidated SQL & JS Functions workspace with `ALL | SQL | JS FN | OVERRIDE` filters, **Access Rule + Visual Rule Builder**, **Quick Query Builder (`ctx.db`)**, **Starter Templates**, and **Live Test Runner** (replacing legacy `/api/endpoints`, `/api/custom/*`, and `/api/e/*` endpoints while keeping admin-only `/api/sql` and `/api/transactions`).
- **Bucket Storage Explorer (`railStorageBtn`)**: Buckets sidebar, disk usage metrics, Table & Grid Cards view, MIME type filters, Lightbox preview, 1-Click Copy URL, Upload Slide-Over Drawer, and **Zero Orphaned Files** lifecycle cleanup.
- **Unified API Endpoints & Access Rules Modal**: Independent `list_rule` vs `all_rule`, quick role presets (`Auth`, `Public`, `Owner`, `Admin`), RBAC expressions, **Server-Side Field Projections**, and **2-Level Relations System** (`auto_load_relations`, per-endpoint overrides, `?with=`).
- **Cron & Scheduled Tasks UI + Visual Schedule Builder**: **Settings → Cron & Tasks** tab with live stats, execution logs, Visual Schedule Builder (_Interval_, _Daily_, _Specific Days_, _Monthly_, _Yearly_, _Custom_), and `function`, `sql`, and `http` job types.
- **SMTP Mailer & Ergonomic UI**: Customizable HTML Email Templates with live iframe preview modal, SMTP test sender, and custom `#padiConfirmModal` / `#padiPromptModal` dialogs.

#### 🌾 Official PadiBase JavaScript / TypeScript SDK (`padi_js_sdk`)

- Zero external dependencies, Shared Singleton pattern, Direct HTTP methods (`padi.get`, `padi.post`, `padi.patch`, `padi.delete`), `padi.table()` CRUD, reactive `authStore`, Auto Realtime SSE subscriptions (`subscribe`), `padi.cron` (`CronService`), and `padi.functions` / `padi.fn()` (`FunctionService`).
