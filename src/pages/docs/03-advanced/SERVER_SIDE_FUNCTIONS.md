# ⚡ Server-Side JS Functions (`/api/fn/*`)

PadiBase Studio includes an **Embedded JavaScript Runtime** (`rquickjs` / QuickJS-NG) inside the single Rust executable. Write custom business logic, multi-table atomic transactions, multi-query dashboard aggregations, external API integrations, webhook signature verifiers, and Active Record CRUD in `./padi_functions/*.js` — with **automatic hot-reload**, **in-memory pre-compiled worker pool**, **zero-double-parse JSON streaming**, and **zero binary recompilation**.

---

## 🎯 Why Server-Side JS Functions?

> **Note:** Legacy SQL Endpoints (`/api/custom/*` & `/api/endpoints`) have been consolidated into **JS Functions** so every custom endpoint is local-file-based, version-controlled, and AI-friendly.

| Use Case | Auto CRUD (`/api/{table}`) | JS Functions (`/api/fn/*` & `config.route`) |
|---|:---:|:---:|
| Standard table CRUD & relations | ✅ | ✅ (via `ctx.collection()`) |
| Override built-in `/api/{table}` routes | — | ✅ (`config.route`) |
| Joins, aggregates, paginated SQL | — | ✅ (`ctx.db.paginate` / `query`) |
| Dynamic parent + N child items (`for` loop) | — | ✅ |
| Multi-query dashboard in 1 JSON response | — | ✅ |
| External HTTP calls + HMAC webhook verify | — | ✅ |
| Edit as local files with AI & Git | — | ✅ (`padibase.d.ts` & `AGENTS.md`) |

#### Benchmark (`autocannon -c 100 -d 10`, release build)
| Endpoint | Req/Sec (Avg) | Peak Req/Sec | p50 Latency | Avg Latency |
|---|---:|---:|---:|---:|
| `/api/fn/*` (**`rquickjs`** + raw JSON streaming) | **7,039 req/s** | **7,327 req/s** | **6 ms** | **13.71 ms** |
| `/api/{table}` (Native Rust built-in CRUD) | **6,296 req/s** | 6,415 req/s | 15 ms | 15.38 ms |

> *Note: Sample local benchmark results — actual throughput and latency may vary depending on hardware, OS, database engine, query complexity, and workload.*

---

## 🚀 Architecture: Hybrid File-Based + Unified Studio UI

1. **File-Based (`./padi_functions/*.js`)**:
   - Every `.js` file in `./padi_functions/` (configurable via `PADI_FUNCTIONS_DIR`) is automatically exposed as a REST endpoint:
     - `padi_functions/checkout.js` → `POST /api/fn/checkout`
     - `padi_functions/reports/dashboard.js` → `GET /api/fn/reports/dashboard`
2. **In-Memory Source Cache & Pre-Compiled Worker Pool**:
   - `padiBase` caches preprocessed source + config in RAM and maintains a dedicated JS worker pool with pre-compiled handlers.
   - Whenever a `.js` file is modified (via IDE/AI or Studio UI), `mtime` & size are checked automatically for **instant hot-reload** without restarting the server.
3. **JS Functions Studio & Visual Query Builder Integration**:
   - Manage all JS Functions and Route Overrides under **JS Functions** (`/_padibase/endpoints`) in PadiBase Studio.
   - Includes **Copy AI Prompt** (copies live table schemas, RBAC roles, runtime rules, and current code), **Visual Rule Builder**, **Quick Query Builder (`ctx.db`)**, **Starter Templates**, **Live Test Runner** (with `req.params`, `req.query`, `req.body`, and `ctx.log`), and **1-click Create JS Function** from the Visual SQL Query Builder.

---

## 🤖 AI-Ready Context (`padibase.d.ts` & `AGENTS.md`)

On startup and whenever a collection schema changes, `padiBase` automatically generates:
- `padi_functions/padibase.d.ts` — Full TypeScript definitions for `req`, `ctx.db`, `ctx.http`, `ctx.crypto`, `ctx.auth`, and **auto-generated interfaces for every table & column** in your active database.
- `padi_functions/AGENTS.md` — Concise conventions and patterns for AI coding assistants.

Add JSDoc `@param` annotations to get full IDE autocomplete in plain `.js` files:

```js
/**
 * @param {import('./padibase').PadiRequest} req
 * @param {import('./padibase').PadiContext} ctx
 */
export default function handler(req, ctx) {
  return ctx.json({ ok: true });
}
```

---

## ⚙️ Function Configuration (`export const config`)

```js
export const config = {
  methods: ["POST"],       // Allowed HTTP methods (default: ["GET", "POST"])
  rule: "authenticated",   // "public" | "authenticated" | "admin" | rule expression
  timeoutMs: 10000,        // Execution timeout in ms (100 - 60000)
  // route: "/api/orders/:id",     // Optional: custom route or built-in collection override
  // description: "Order summary", // Optional: shown in Studio & OpenAPI/Postman export
};
```

You can edit `config` directly in code (single-line or multi-line, or `// @route` directives) or use the **Allowed HTTP Methods**, **Access Rule + Visual Rule Builder**, **Timeout**, **Route Override**, and **Description** controls in the Studio UI (two-way synced).

---

## 📚 Context API Reference (`req` & `ctx`)

- **`req`**: `{ method, path, params, query, headers, body }` (`params` holds matched segments from `config.route`; `headers` keys are lowercased).
- **`ctx.auth`**: `{ id, email, role, isAdmin }` from the verified JWT Bearer token, or `null` if unauthenticated.
- **`ctx.collection(name)` / `ctx.model(name)`**: Active Record helper backed by PadiBase's native record engine (returns the **exact same JSON shape as PadiBase's built-in REST API**, and **automatically broadcasts Realtime SSE events** when `realtime` is enabled on the collection — or after `ctx.db.transaction` commits):
  - `.list(opts?)` / `.get(opts?)`: Returns `{ page, perPage, totalItems, totalPages, items }`.
  - `.getOne(id, opts?)` / `.findById(id, opts?)` / `.first(filter?, opts?)`: Returns full `Record` JSON or `null`.
  - `.create(data)` / `.update(id, data)` / `.save(data)`: Returns full `Record` JSON (with auto ID, schema defaults, and timestamps).
  - `.delete(id)` / `.remove(id)`: Returns `{ deleted, id }`.
  - `.count(filter?)`: Returns matching row count.
  - Fluent chain: `.where(filter).sort(expr).expand(rel).page(n).perPage(n)` (and `tx.collection(name)` inside `ctx.db.transaction`).
- **`ctx.db.query(sql, params?)`**: Returns `Row[]`.
- **`ctx.db.queryOne(sql, params?)`**: Returns `Row | null`.
- **`ctx.db.paginate(sql, params?, { page, perPage })`**: Runs a `SELECT`/`WITH` query with automatic `totalItems` & `totalPages` counting and `LIMIT`/`OFFSET`, returning `{ page, perPage, totalItems, totalPages, items }`.
- **`ctx.db.execute(sql, params?)`**: Returns `{ rowsAffected, lastInsertId }`.
- **`ctx.db.transaction((tx) => { ... })`**: Atomic `BEGIN ... COMMIT` block (`tx.query`, `tx.queryOne`, `tx.paginate`, `tx.execute`, `tx.collection`). Any uncaught `throw new Error(...)` automatically rolls back the transaction and discards queued realtime events.
- **`ctx.http.get / post / put / patch / delete(url, options?)`**: Synchronous HTTP client (`{ status, ok, headers, body, text }`). Relative `/api/...` URLs target the local PadiBase instance.
- **`ctx.crypto.hmacSha256(secret, data)`**: Hex HMAC-SHA256 digest.
- **`ctx.crypto.sha256(data)`**: Hex SHA-256 digest.
- **`ctx.crypto.uuid()`**: Generate UUID v4.
- **`ctx.env(key, fallback?)`**: Read environment variable.
- **`ctx.log(...args)`**: Append message to Test Runner console logs.
- **`ctx.json(data, status?, headers?)`**: Return JSON response with custom HTTP status.
- **`ctx.error(message, status?)`**: Return JSON error `{ code, message }`.

> **Note:** Inside PadiBase's embedded JS runtime, `ctx.db.*` and `ctx.http.*` are **synchronous** — no `async`/`await` is needed.

---

## 🧪 Calling Functions via API & SDK

### `fetch`
```js
const res = await fetch('http://127.0.0.1:8085/api/fn/checkout', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  },
  body: JSON.stringify({
    items: [{ product_id: 1, qty: 2 }],
  }),
});
const data = await res.json();
```

### Official JS/TS SDK (`padibase`)
```js
import PadiBase from 'padibase';

const padi = new PadiBase('http://127.0.0.1:8085');
const data = await padi.fn('checkout', {
  method: 'POST',
  body: { items: [{ product_id: 1, qty: 2 }] },
});
```

### `curl`
```bash
curl -X POST "http://127.0.0.1:8085/api/fn/checkout" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <JWT_TOKEN>" \
  -d '{"items":[{"product_id":1,"qty":2}]}'
```

---

## 📦 Example: Atomic Multi-Table Checkout (`padi_functions/checkout.js`)

```js
export const config = {
  methods: ["POST"],
  rule: "authenticated",
  timeoutMs: 10000,
};

/**
 * @param {import('./padibase').PadiRequest} req
 * @param {import('./padibase').PadiContext} ctx
 */
export default function handler(req, ctx) {
  const { items } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return ctx.error("Cart items are required", 400);
  }

  const order = ctx.db.transaction((tx) => {
    let total = 0;
    for (const item of items) {
      const prod = tx.queryOne(
        "SELECT id, price, stock FROM products WHERE id = ?",
        [item.product_id]
      );
      if (!prod || prod.stock < item.qty) {
        throw new Error("Insufficient stock for product #" + item.product_id);
      }
      total += prod.price * item.qty;
    }

    const res = tx.execute(
      "INSERT INTO orders (user_id, total, status) VALUES (?, ?, 'pending')",
      [ctx.auth.id, total]
    );
    const orderId = res.lastInsertId;

    for (const item of items) {
      tx.execute(
        "INSERT INTO order_items (order_id, product_id, qty) VALUES (?, ?, ?)",
        [orderId, item.product_id, item.qty]
      );
      tx.execute(
        "UPDATE products SET stock = stock - ? WHERE id = ?",
        [item.qty, item.product_id]
      );
    }

    return { orderId, total };
  });

  ctx.log("Created order", order.orderId);
  return ctx.json(order, 201);
}
```

---

## 🧩 Example: Active Record CRUD (`padi_functions/active_record.js`)

Use `ctx.collection(name)` when you want **native PadiBase REST responses** (`{ page, perPage, totalItems, totalPages, items }` and full `Record` objects) out of the box, with full flexibility to customize the response whenever needed:

```js
export const config = {
  methods: ["GET", "POST", "PATCH", "DELETE"],
  rule: "authenticated",
  timeoutMs: 10000,
};

/**
 * @param {import('./padibase').PadiRequest} req
 * @param {import('./padibase').PadiContext} ctx
 */
export default function handler(req, ctx) {
  const customers = ctx.collection("customer");

  if (req.method === "GET") {
    if (req.query.id) {
      const row = customers.getOne(req.query.id);
      return row || ctx.error("Customer not found", 404);
    }
    return customers
      .sort(req.query.sort || "-id")
      .page(req.query.page || 1)
      .perPage(req.query.perPage || 30)
      .list();
  }

  if (req.method === "POST") {
    const created = customers.create(req.body);
    return ctx.json(created, 201);
  }

  if (req.method === "PATCH") {
    return customers.update(req.body?.id ?? req.query.id, req.body);
  }

  return customers.delete(req.body?.id ?? req.query.id);
}
```
