# ⚡ Server-Side JS Functions (`/api/fn/*`)

PadiBase Studio includes an **Embedded JavaScript Runtime** (`rquickjs` / QuickJS-NG) inside the single Rust executable. Write custom business logic, multi-table atomic transactions, multi-query dashboard aggregations, external API integrations, webhook signature verifiers, and Active Record CRUD in `./padi_functions/*.js` — with **automatic hot-reload**, **in-memory pre-compiled worker pool**, **zero-double-parse JSON streaming**, and **zero binary recompilation**.

---

## 🎯 Why Server-Side JS Functions?

> **Note:** Legacy SQL Endpoints (`/api/custom/*` & `/api/endpoints`) have been consolidated into **JS Functions** so every custom endpoint is local-file-based, version-controlled, and AI-friendly.

| Use Case | Auto CRUD (`/api/{table}`) | JS Functions (`/api/fn/*` & `config.route`) |
|---|:---:|:---:|
| Standard table CRUD & relations | ✅ | ✅ (via `ctx.table()`) |
| Override built-in `/api/{table}` routes | — | ✅ (`config.route`) |
| Joins, aggregates, paginated SQL | — | ✅ (`ctx.db.paginate` / `query`) |
| Dynamic parent + N child items (`for` loop) | — | ✅ |
| Multi-query dashboard in 1 JSON response | — | ✅ |
| External HTTP calls + HMAC webhook verify | — | ✅ |
| Edit as local files with AI & Git | — | ✅ (`padibase.d.ts` & `.agents/skills/padibase/SKILL.md`) |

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

## 🤖 AI-Ready Context (`padibase.d.ts` & `.agents/skills/padibase/SKILL.md`)

On startup and whenever a collection schema changes in `development` mode, `padiBase` automatically generates:
- `padi_functions/padibase.d.ts` — Full TypeScript definitions for `req`, `ctx.db`, `ctx.http`, `ctx.crypto`, `ctx.auth`, and **auto-generated interfaces for every table & column** in your active database.
- `.agents/skills/padibase/SKILL.md` — Standard Agent Skill entry point (with reference docs `tables.md`, `api-list.md`, `auth-api.md`, `migrations.md`, `js-examples.md`, `js-sdk.md`, `roles.md`, `security-and-performance.md`, and `reverse-proxy.md`) auto-discovered by Antigravity and other Agent Skills-compatible AI coding assistants.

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
- **`ctx.table(name)`**: Active Record helper backed by PadiBase's native record engine (returns the **exact same JSON shape as PadiBase's built-in REST API**, and **automatically broadcasts Realtime SSE events** when `realtime` is enabled on the table — or after `ctx.db.transaction` commits):
  - `.list(opts?)` / `.get(opts?)`: Returns `{ page, perPage, totalItems, totalPages, items }`.
  - `.getOne(id, opts?)` / `.findById(id, opts?)` / `.first(filter?, opts?)`: Returns full `Record` JSON or `null`.
  - `.create(data)` / `.update(id, data)` / `.save(data)`: Returns full `Record` JSON (with auto ID, schema defaults, and timestamps).
  - `.delete(id)` / `.remove(id)`: Returns `{ deleted, id }`.
  - `.count(filter?)`: Returns matching row count.
  - Fluent chain: `.where(filter).sort(expr).expand(rel).page(n).perPage(n)` (and `tx.table(name)` inside `ctx.db.transaction`).
- **`ctx.db.query(sql, params?)`**: Returns `Row[]`.
- **`ctx.db.queryOne(sql, params?)`**: Returns `Row | null`.
- **`ctx.db.paginate(sql, params?, { page, perPage })`**: Runs a `SELECT`/`WITH` query with automatic `totalItems` & `totalPages` counting and `LIMIT`/`OFFSET`, returning `{ page, perPage, totalItems, totalPages, items }`.
- **`ctx.db.execute(sql, params?)`**: Returns `{ rowsAffected, lastInsertId }`.
- **`ctx.db.transaction((tx) => { ... })`**: Atomic `BEGIN ... COMMIT` block (`tx.query`, `tx.queryOne`, `tx.paginate`, `tx.execute`, `tx.collection`). Any uncaught `throw new Error(...)` automatically rolls back the transaction and discards queued realtime events.
- **`ctx.http.get / post / put / patch / delete(url, options?)`**: Synchronous HTTP client (`{ status, ok, headers, body, text }`). Relative `/api/...` URLs target the local PadiBase instance.
- **`ctx.crypto.hmacSha256(secret, data)`**: Hex HMAC-SHA256 digest.
- **`ctx.crypto.sha256(data)`**: Hex SHA-256 digest.
- **`ctx.crypto.uuid()`**: Generate UUID v4.
- **`ctx.cache`**: Uses Redis when `REDIS_URL` is configured, otherwise automatic in-memory RAM fallback:
  - `.get(key)`: Return cached value or `null`.
  - `.set(key, value, ttlSeconds?)`: Store JSON-serializable value (default TTL `60s`; `0` = no expiry).
  - `.del(key)` / `.delPrefix(prefix)`: Remove single key or all keys matching a prefix.
  - `.remember(key, ttlSeconds, fn)`: Return cached value or compute via `fn()`, cache it, and return it.
  - `.isRedis()`: Returns `true` when backed by Redis.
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
  const { customer_id, invoice_number, payment_method = "cash", items = [] } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return ctx.error("Cart items are required", 400);
  }

  const sale = ctx.db.transaction((tx) => {
    let subTotal = 0;
    const lineItems = [];

    for (const row of items) {
      const item = tx.queryOne(
        "SELECT id, name, stock, sell_price FROM items WHERE id = ?",
        [row.item_id]
      );
      if (!item || item.stock < row.quantity) {
        throw new Error("Insufficient stock for item #" + row.item_id);
      }
      const lineSub = (item.sell_price * row.quantity) - Number(row.discount || 0);
      subTotal += lineSub;
      lineItems.push({ ...row, unit_price: item.sell_price, discount: Number(row.discount || 0), sub_total: lineSub });
    }

    const primary = tx.table("sales").create({
      invoice_number: invoice_number || `INV-${Date.now()}`,
      sale_data: new Date().toISOString().slice(0, 10),
      sub_total: subTotal,
      discount_amount: 0,
      tax_amount: 0,
      grand_total: subTotal,
      payment_method,
      status: "paid",
      customer_id: customer_id || null,
    });

    for (const line of lineItems) {
      tx.table("sale_items").create({
        sale_id: primary.id,
        item_id: line.item_id,
        quantity: line.quantity,
        unit_price: line.unit_price,
        discount: line.discount,
        sub_total: line.sub_total,
      });
      tx.execute(
        "UPDATE items SET stock = stock - ? WHERE id = ?",
        [line.quantity, line.item_id]
      );
    }

    return primary;
  });

  ctx.log("Created sale", sale.id);
  return ctx.json(sale, 201);
}
```

---

## 🧩 Example: Active Record CRUD (`padi_functions/active_record.js`)

> [!NOTE]
> **Internal CRUD vs JS Functions:** If you only need standard single-table CRUD (`/api/<table>`, `/api/<table>/:id`) with the exact same behavior, **always prefer PadiBase's built-in Rust REST API** (zero code to maintain, native field/relation projections, RBAC rules, and automatic Realtime SSE). The CRUD examples below are **reference templates** for when you need to add custom validation, business logic, or response shaping.

Use `ctx.table(name)` when you want **native PadiBase REST responses** (`{ page, perPage, totalItems, totalPages, items }` and full `Record` objects) out of the box, with full flexibility to customize the response whenever needed:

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
  const customers = ctx.table("customer");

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

---

## 🗄️ Example: Standard Raw SQL CRUD (`padi_functions/items_raw.js`)

Use `ctx.db.query`, `ctx.db.queryOne`, `ctx.db.paginate`, and `ctx.db.execute` directly when you want full SQL control without Active Record (`ctx.collection`):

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
  if (req.method === "GET") {
    if (req.query.id) {
      const item = ctx.db.queryOne(
        "SELECT id, code, name, stock, buy_price, sell_price FROM items WHERE id = ?",
        [req.query.id]
      );
      return item ? ctx.json(item) : ctx.error("Item not found", 404);
    }

    const q = (req.query.q || "").trim();
    const whereSql = q ? "WHERE name LIKE ? OR code LIKE ?" : "";
    const params = q ? [`%${q}%`, `%${q}%`] : [];
    return ctx.db.paginate(
      `SELECT id, code, name, stock, buy_price, sell_price FROM items ${whereSql} ORDER BY name ASC`,
      params,
      { page: Number(req.query.page || 1), perPage: Number(req.query.perPage || 20) }
    );
  }

  if (req.method === "POST") {
    const { code, name, stock = 0, buy_price = 0, sell_price = 0 } = req.body || {};
    if (!code || !name) return ctx.error("code and name are required", 400);

    const id = ctx.crypto.uuid().replace(/-/g, "").slice(0, 15);
    ctx.db.execute(
      "INSERT INTO items (id, code, name, stock, buy_price, sell_price) VALUES (?, ?, ?, ?, ?, ?)",
      [id, code, name, Number(stock), Number(buy_price), Number(sell_price)]
    );
    return ctx.json(ctx.db.queryOne("SELECT * FROM items WHERE id = ?", [id]), 201);
  }

  if (req.method === "PATCH") {
    const id = req.body?.id ?? req.query.id;
    if (!id) return ctx.error("id is required", 400);

    const { name, stock, sell_price } = req.body || {};
    const res = ctx.db.execute(
      "UPDATE items SET name = COALESCE(?, name), stock = COALESCE(?, stock), sell_price = COALESCE(?, sell_price) WHERE id = ?",
      [name ?? null, stock ?? null, sell_price ?? null, id]
    );
    if (res.rowsAffected === 0) return ctx.error("Item not found", 404);
    return ctx.json(ctx.db.queryOne("SELECT * FROM items WHERE id = ?", [id]));
  }

  const id = req.body?.id ?? req.query.id;
  if (!id) return ctx.error("id is required", 400);
  const res = ctx.db.execute("DELETE FROM items WHERE id = ?", [id]);
  if (res.rowsAffected === 0) return ctx.error("Item not found", 404);
  return ctx.json({ deleted: true, id });
}
```

---

## 🔀 Example: Single-Purpose Endpoints (`GET`, `CREATE`, `UPDATE`, `DELETE`)

When you prefer separate files per operation, each endpoint can use either **Active Record** or **Raw SQL**:

### 1. GET List & Detail
**Active Record (`padi_functions/items_get_ar.js`)**
```js
export const config = { methods: ["GET"], rule: "authenticated", timeoutMs: 10000 };

export default function handler(req, ctx) {
  const items = ctx.table("items");
  if (req.query.id) {
    const row = items.getOne(req.query.id);
    return row || ctx.error("Item not found", 404);
  }
  return items
    .where(req.query.q ? `name LIKE '%${req.query.q}%'` : "")
    .sort("name")
    .page(Number(req.query.page || 1))
    .perPage(Number(req.query.perPage || 20))
    .list();
}
```

**Raw SQL (`padi_functions/items_get_sql.js`)**
```js
export const config = { methods: ["GET"], rule: "authenticated", timeoutMs: 10000 };

export default function handler(req, ctx) {
  if (req.query.id) {
    const row = ctx.db.queryOne("SELECT * FROM items WHERE id = ?", [req.query.id]);
    return row ? ctx.json(row) : ctx.error("Item not found", 404);
  }
  const q = (req.query.q || "").trim();
  const whereSql = q ? "WHERE name LIKE ? OR code LIKE ?" : "";
  const params = q ? [`%${q}%`, `%${q}%`] : [];
  return ctx.db.paginate(
    `SELECT * FROM items ${whereSql} ORDER BY name ASC`,
    params,
    { page: Number(req.query.page || 1), perPage: Number(req.query.perPage || 20) }
  );
}
```

### 2. CREATE (`POST`)
**Active Record (`padi_functions/items_create_ar.js`)**
```js
export const config = { methods: ["POST"], rule: "authenticated", timeoutMs: 10000 };

export default function handler(req, ctx) {
  const { code, name, stock = 0, buy_price = 0, sell_price = 0 } = req.body || {};
  if (!code || !name) return ctx.error("code and name are required", 400);

  const created = ctx.table("items").create({
    code,
    name,
    stock: Number(stock),
    buy_price: Number(buy_price),
    sell_price: Number(sell_price),
  });
  return ctx.json(created, 201);
}
```

**Raw SQL (`padi_functions/items_create_sql.js`)**
```js
export const config = { methods: ["POST"], rule: "authenticated", timeoutMs: 10000 };

export default function handler(req, ctx) {
  const { code, name, stock = 0, buy_price = 0, sell_price = 0 } = req.body || {};
  if (!code || !name) return ctx.error("code and name are required", 400);

  const id = ctx.crypto.uuid().replace(/-/g, "").slice(0, 15);
  ctx.db.execute(
    "INSERT INTO items (id, code, name, stock, buy_price, sell_price) VALUES (?, ?, ?, ?, ?, ?)",
    [id, code, name, Number(stock), Number(buy_price), Number(sell_price)]
  );
  return ctx.json(ctx.db.queryOne("SELECT * FROM items WHERE id = ?", [id]), 201);
}
```

### 3. UPDATE (`PATCH` / `PUT`)
**Active Record (`padi_functions/items_update_ar.js`)**
```js
export const config = { methods: ["PATCH", "PUT"], rule: "authenticated", timeoutMs: 10000 };

export default function handler(req, ctx) {
  const id = req.params.id ?? req.body?.id ?? req.query.id;
  if (!id) return ctx.error("id is required", 400);
  return ctx.json(ctx.table("items").update(id, req.body || {}));
}
```

**Raw SQL (`padi_functions/items_update_sql.js`)**
```js
export const config = { methods: ["PATCH", "PUT"], rule: "authenticated", timeoutMs: 10000 };

export default function handler(req, ctx) {
  const id = req.params.id ?? req.body?.id ?? req.query.id;
  if (!id) return ctx.error("id is required", 400);

  const { name, stock, sell_price } = req.body || {};
  const res = ctx.db.execute(
    "UPDATE items SET name = COALESCE(?, name), stock = COALESCE(?, stock), sell_price = COALESCE(?, sell_price) WHERE id = ?",
    [name ?? null, stock ?? null, sell_price ?? null, id]
  );
  if (res.rowsAffected === 0) return ctx.error("Item not found", 404);
  return ctx.json(ctx.db.queryOne("SELECT * FROM items WHERE id = ?", [id]));
}
```

### 4. DELETE
**Active Record (`padi_functions/items_delete_ar.js`)**
```js
export const config = { methods: ["DELETE"], rule: "authenticated", timeoutMs: 10000 };

export default function handler(req, ctx) {
  const id = req.params.id ?? req.body?.id ?? req.query.id;
  if (!id) return ctx.error("id is required", 400);
  return ctx.json(ctx.table("items").delete(id));
}
```

**Raw SQL (`padi_functions/items_delete_sql.js`)**
```js
export const config = { methods: ["DELETE"], rule: "authenticated", timeoutMs: 10000 };

export default function handler(req, ctx) {
  const id = req.params.id ?? req.body?.id ?? req.query.id;
  if (!id) return ctx.error("id is required", 400);

  const res = ctx.db.execute("DELETE FROM items WHERE id = ?", [id]);
  if (res.rowsAffected === 0) return ctx.error("Item not found", 404);
  return ctx.json({ deleted: true, id });
}
```

---

## 📊 Example: Multi-Query Dashboard Analytics (`padi_functions/dashboard.js`)

Combine multiple `ctx.db.queryOne` and `ctx.db.query` calls in a single endpoint to serve KPI cards, daily charts, top-selling items, and recent transactions:

```js
export const config = {
  methods: ["GET"],
  rule: "admin",
  timeoutMs: 10000,
};

/**
 * @param {import('./padibase').PadiRequest} req
 * @param {import('./padibase').PadiContext} ctx
 */
export default function handler(req, ctx) {
  const startDate = req.query.start_date || "2000-01-01";
  const endDate = req.query.end_date || "2099-12-31";

  const kpi = ctx.db.queryOne(
    `SELECT
       COUNT(*) AS total_transactions,
       COALESCE(SUM(grand_total), 0) AS total_revenue,
       COALESCE(AVG(grand_total), 0) AS avg_order_value
     FROM sales
     WHERE DATE(sale_data) BETWEEN ? AND ?`,
    [startDate, endDate]
  );

  const inventory = ctx.db.queryOne(
    "SELECT COUNT(*) AS total_items, SUM(CASE WHEN stock <= 10 THEN 1 ELSE 0 END) AS low_stock_items FROM items"
  );

  const daily_chart = ctx.db.query(
    `SELECT DATE(sale_data) AS day, COUNT(*) AS orders, COALESCE(SUM(grand_total), 0) AS revenue
     FROM sales
     WHERE DATE(sale_data) BETWEEN ? AND ?
     GROUP BY DATE(sale_data)
     ORDER BY day DESC
     LIMIT 30`,
    [startDate, endDate]
  );

  const top_items = ctx.db.query(
    `SELECT i.id, i.code, i.name, SUM(si.quantity) AS total_qty, COALESCE(SUM(si.sub_total), 0) AS total_sales
     FROM sale_items si
     INNER JOIN items i ON i.id = si.item_id
     INNER JOIN sales s ON s.id = si.sale_id
     WHERE DATE(s.sale_data) BETWEEN ? AND ?
     GROUP BY i.id, i.code, i.name
     ORDER BY total_qty DESC
     LIMIT 5`,
    [startDate, endDate]
  );

  const recent_sales = ctx.db.query(
    `SELECT s.id, s.invoice_number, s.sale_data, s.grand_total, s.payment_method, s.status, c.name AS customer_name
     FROM sales s
     LEFT JOIN customer c ON c.id = s.customer_id
     ORDER BY s.sale_data DESC, s.id DESC
     LIMIT 10`
  );

  return ctx.json({
    range: { startDate, endDate },
    kpi: { ...kpi, ...inventory },
    daily_chart,
    top_items,
    recent_sales,
  });
}
```
