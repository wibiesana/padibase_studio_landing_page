# 🌾 PadiBase Studio Landing Page & Documentation Hub

Official Landing Page & Documentation Hub for **PadiBase Studio** (High-Performance Multi-Database Backend-as-a-Service in Rust with Embedded Admin Dashboard & Official JS/TS SDK).

## Install dependencies
```bash
npm install
```

## Start the app in development mode
```bash
npx quasar dev
```

## Build the app for production
```bash
npx quasar build
```

---

## ⚡ Custom API: SQL Endpoint vs JS Function

PadiBase Studio provides two ways to build custom endpoints in **Custom API (`SQL & JS`)** without recompiling the Rust binary:

### Similarities
- **Unified Management**: Both are managed in **Custom API** with the Live Test Runner, Visual Rule Builder, and Example API Address + Params.
- **Same RBAC & Security**: Both support `public`, `authenticated` / `@request.auth.id != ""`, `admin`, `Owner`, and custom role expressions (`@request.auth.role = '...'`).
- **Database & Transactions**: Both connect directly to the PadiBase DB pool (`SQLite` / `MySQL` / `PostgreSQL`) with atomic transactions (auto-rollback on error).
- **Zero Recompile**: Changes take effect immediately at runtime.

### Key Differences

| Aspect | SQL Endpoint (`/api/custom/*` & Override) | JS Function (`/api/fn/*`) |
|---|---|---|
| **Storage** | Stored in `_custom_endpoints` system table | Local files `./padi_functions/*.js` (hot-reload + Git-friendly) |
| **Override Built-in Routes** | **Can** override built-in `/api/{table}` routes | Scoped to `/api/fn/*` |
| **Multi-Step Logic** | Limited to static SQL statements | Full JS control flow (`if/else`, `for` loops, validation, JSON transforms) |
| **Active Record & Resource** | Raw SQL | Supports **Active Record (`ctx.collection`)** with automatic **Resource Field Projection** & relations (plus `.raw()`), alongside Raw SQL (`ctx.db`) |
| **External Integrations** | Not supported | Supported (`ctx.http`, `ctx.crypto.hmacSha256`, `ctx.env`, webhooks) |
| **AI & IDE Workflow** | Edited via Studio UI | Edited via Studio UI or IDE/AI with `padibase.d.ts` & `AGENTS.md` autocomplete |
| **Cron Jobs** | Via HTTP/SQL | Directly runnable as a **Cron Job (`Job Type: JS Function`)** |

### Pros, Cons & Execution Speed
- **SQL Endpoint** *(Fastest)*:
  - **Pros**: Native Rust execution (`Axum` → `SQLx` → JSON) with zero JS runtime overhead (< ~0.2–0.5 ms extra in release builds), and can override `/api/{table}` routes.
  - **Cons**: Cannot loop dynamically over JSON array payloads or make outbound HTTP requests.
- **JS Function** *(Near-Native Speed & Flexible)*:
  - **Pros**: Ideal for complex business logic, multi-table loops in a single transaction, custom validation, external APIs/webhooks, and **Active Record (`ctx.collection`)** CRUD returning native PadiBase REST responses. Powered by **`rquickjs` (QuickJS-NG)** with pre-compiled worker pool, 500ms stat cache, and zero-double-parse raw JSON streaming (e.g. **~7,039 req/s**, **6 ms p50 latency** at 100 concurrent connections in release builds; *results may vary depending on hardware, OS, database engine, and workload*).
  - **Cons**: Requires a C compiler when compiling from source (standard on Linux/macOS/MSVC/GitHub Actions) and cannot directly override `/api/{table}`.

> **Practical Recommendation**: Use **SQL Endpoints** for read-heavy reports/aggregations or overriding `/api/{table}`. Use **JS Functions** for multi-step business logic, external integrations, or **Active Record (`ctx.collection`)** CRUD.
