# ⚡ JS Functions, Route Overrides & Postman Export

The **JS Functions** workspace (`/_padibase/endpoints`) in PadiBase Studio serves as the command center for authoring hot-reloaded **JS Functions (`/api/fn/*`)** & **Route Overrides (`config.route`)**, while **Settings → Cron & Tasks** schedules background jobs and the **API Exporter** exports your full specification to **Postman**, **Insomnia**, and **OpenAPI v3** in a single click.

---

## 📋 Table of Contents

1. [🧭 Workspace Overview](#1-workspace-overview)
2. [📡 Live Auto-Generated REST Endpoints](#2-live-auto-generated-rest-endpoints)
3. [🛠️ Server-Side JS Functions & Route Overrides (/api/fn/*)](#3-server-side-js-functions--route-overrides-apifn)
4. [⏰ Background Cron Tasks & Scheduled Functions](#4-background-cron-tasks--scheduled-functions)
5. [📑 1-Click Postman Collection v2.1.0 Exporter](#5-1-click-postman-collection-v210-exporter)
6. [🚀 Importing into Postman, Insomnia & Bruno](#6-importing-into-postman-insomnia--bruno)

---

## 1. 🧭 Workspace Overview

Opening **JS Functions** presents:
- **Hot-Reloaded Function List**: All `.js` files in `padi_functions/` with `OVERRIDE` badges and HTTP method filters.
- **Access Rule Status**: Visual Rule Builder & RBAC presets (`Public`, `Require Auth`, `Owner`, `Roles`).
- **AI-Friendly Tooling**: 1-click **Sync .d.ts** (`padibase.d.ts` & `.agents/skills/padibase/SKILL.md`) and **Copy AI Prompt** for ChatGPT / Claude / IDE agents.
- **Quick Export**: 1-click download of the entire system API specification (including JS Functions) in Postman, Insomnia, or OpenAPI v3 format.

---

## 2. 📡 Live Auto-Generated REST Endpoints

Every collection automatically exposes standard high-performance REST routes:

```text
┌────────┬───────────────────────────────────┬────────────────────────────────────────┐
│ Method │ Endpoint Route                    │ Description                            │
├────────┼───────────────────────────────────┼────────────────────────────────────────┤
│ GET    │ /api/:table                       │ Paginated list (?page=1&perPage=20)    │
│ GET    │ /api/:table/all                   │ Complete table dump without pagination │
│ GET    │ /api/:table/:id                   │ Single record detail by ID             │
│ POST   │ /api/:table                       │ Insert a new record                    │
│ PATCH  │ /api/:table/:id                   │ Partial record update                  │
│ DELETE │ /api/:table/:id                   │ Delete record                          │
│ POST   │ /api/:table/batch                 │ Batch Create multiple rows from JSON   │
│ DELETE │ /api/:table/batch                 │ Batch Delete selected row IDs          │
│ POST   │ /api/collections/:auth/login      │ Auth Table login (Argon2id + JWT)      │
│ POST   │ /api/collections/:auth/register   │ Auth Table user self-registration      │
└────────┴───────────────────────────────────┴────────────────────────────────────────┘
```

### Supported Query Parameters:
- **`?page=1&perPage=30`**: Pagination controls.
- **`?sort=-created_at,name`**: Sorting (`-` indicates Descending).
- **`?filter=(status='active' && price > 1000)`**: Conditional filter expressions.
- **`?fields=id,title,cover_url`**: Field projection requesting specific columns.

---

## 3. 🛠️ Server-Side JS Functions & Route Overrides (`/api/fn/*`)

When your application needs complex joins, paginated SQL reports, or business logic beyond standard CRUD, **you do not need to recompile Rust backend code**. Create a JS Function directly from Studio or in `./padi_functions/*.js`:

### Creating a JS Function:
1. Click **"+ New Function"**.
2. **Function Name**: Enter an identifier (e.g., `monthly_revenue`). The route will be live at `/api/fn/monthly_revenue` (or a custom path via `config.route`).
3. **HTTP Methods & Access Rule**: Choose allowed methods and who can call it (e.g., `@request.auth.role = 'admin'`).
4. **Synchronous JS Handler with `ctx.db.paginate`**:
   ```js
   export const config = {
     methods: ["GET"],
     rule: '@request.auth.role = "admin"',
     timeoutMs: 10000,
     description: "Monthly completed revenue report",
   };

   export default function handler(req, ctx) {
     return ctx.db.paginate(
       `SELECT DATE_TRUNC('month', created_at) AS order_month,
               COUNT(id) AS total_transactions,
               SUM(total_amount) AS gross_revenue,
               AVG(total_amount) AS average_ticket
        FROM orders
        WHERE status = 'completed' AND created_at >= ?
        GROUP BY order_month
        ORDER BY order_month DESC`,
       [req.query.start_date || "2026-01-01"],
       { page: Number(req.query.page || 1), perPage: Number(req.query.perPage || 12) }
     );
   }
   ```
5. Click **"Create Function"**.

### Invoking the JS Function:
Pass query parameters for `GET` or JSON body for `POST`:
```bash
curl -X GET "http://127.0.0.1:8085/api/fn/monthly_revenue?start_date=2026-01-01&page=1&perPage=12" \
  -H "Authorization: Bearer <ADMIN_JWT_TOKEN>"
```

PadiBase executes the query via an **SQLx Prepared Statement** and outputs clean paginated JSON:
```json
{
  "status": 200,
  "success": true,
  "items": [
    {
      "order_month": "2026-04-01T00:00:00Z",
      "total_transactions": 1420,
      "gross_revenue": 345000000,
      "average_ticket": 242957.74
    }
  ]
}
```

---

## 4. ⏰ Background Cron Tasks & Scheduled SQL

PadiBase includes a built-in **Cron Scheduler** inside the binary:
- Schedule specific SQL queries to run automatically in the background (e.g., purging expired tokens, archiving old records, calculating daily totals).
- Uses standard 5-part cron syntax (`* * * * *` for minute, hour, day of month, month, day of week).
- Example: `0 2 * * *` runs daily at 2:00 AM.

---

## 5. 📑 1-Click Postman Collection v2.1.0 Exporter

Export your entire backend API into standard **Postman Collection v2.1.0 JSON** files.

### A. Export from Studio UI
- Click **"Export Postman Collection"** in the API Config workspace or any table header.
- The JSON file downloads directly in your browser.

### B. Export via Binary CLI
```bash
# Export full system and all collections to ./api_collection:
./padibase api-collection --force

# Export a single collection only:
./padibase api-collection --collection posts --force

# Customize output directory and base URL:
./padibase api-collection --output ./my_postman --base-url "http://127.0.0.1:8085"
```

Generated files:
1. `padi_base_api_collection.json`: Complete master collection covering Admin Gateway, Auth, Collections, Batch Operations, and Realtime SSE.
2. `<table_name>_collection.json`: Modular per-table collection.

---

## 6. 🚀 Importing into Postman, Insomnia & Bruno

1. Open your API client (**Postman**, **Insomnia**, **Bruno**, or **Thunder Client**).
2. Select **Import** -> Choose the exported JSON file.
3. All folders, endpoints, query parameters, and payload schemas load automatically!
4. **Auto-Saved JWT Tokens**:
   Executing the login request (`auth-with-password`) automatically stores the returned JWT token into the collection variable `{{token}}`, authenticating all subsequent requests without copy-pasting.
