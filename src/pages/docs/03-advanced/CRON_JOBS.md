# ⏱️ Cron & Scheduled Tasks (`/api/cron/jobs`)

PadiBase Studio includes a built-in **Tokio Background Cron Scheduler** (evaluating due tasks every 15 seconds at minute precision) so you can automate recurring database maintenance, external HTTP webhooks, and **Server-Side JS Functions** without external cron daemons.

---

## 🧭 Managing Cron Jobs in Studio UI

Navigate to **Settings → Cron & Tasks** in PadiBase Studio (`/_padibase/`):
- View live task stats (`Total Tasks`, `Active Tasks`, `15s Loop (Tokio)`, `SQL • HTTP • FN`).
- Toggle tasks active/paused inline.
- Click **Play** to trigger any task immediately and inspect **Execution Logs** (status, duration in `ms`, output, and error details).
- Use the **Right-Side Full-Height Drawer** with the **Visual Schedule Builder**.

---

## 🗓️ Visual Schedule Builder & Cron Expressions

The scheduler supports standard 5-field cron expressions (`min hour day month weekday`, where `0` or `7` = Sunday) as well as macros (`@yearly`, `@monthly`, `@weekly`, `@daily`, `@hourly`, `@every 15m`):

| Mode | Example | Cron Expression |
|---|---|---|
| **Interval** | Every 15 minutes | `*/15 * * * *` |
| **Daily** | Every day at 00:00 UTC | `0 0 * * *` |
| **Specific Days** | Weekdays (Mon–Fri) at 08:00 UTC | `0 8 * * 1-5` |
| **Specific Days** | Mon, Wed, Fri at 09:30 UTC | `30 9 * * 1,3,5` |
| **Monthly** | 1st of every month at 00:00 UTC | `0 0 1 * *` |
| **Yearly** | Every January 1 at 00:00 UTC | `0 0 1 1 *` or `@yearly` |
| **Yearly (Custom Date)** | Every August 17 at 08:00 UTC | `0 8 17 8 *` |

> **Timezone Note:** All cron schedules are evaluated in **UTC**. For WIB (UTC+7), subtract 7 hours (e.g., 08:00 WIB = `0 1 * * *` UTC).

---

## ⚙️ Supported Task Types

1. **SQL (`sql`)**: Execute one or more `;`-separated SQL statements directly against the active database pool (e.g. `DELETE FROM logs WHERE created_at < datetime('now', '-30 days'); VACUUM;`).
2. **HTTP API (`http`)**: Send `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, or `HEAD` requests with custom JSON headers & body. Relative `/api/...` paths target the local PadiBase server.
3. **JS Function (`function`)**: Execute any file in `./padi_functions/*.js` directly on schedule with an optional JSON payload (`req.body`).

---

## 🔌 REST API & JS SDK

### REST Endpoints (Superuser / Admin Only)
- `GET /api/cron/jobs` — List all cron jobs with calculated `next_run_at`.
- `POST /api/cron/jobs` — Create a cron job.
- `PATCH /api/cron/jobs/{id}` — Update schedule, payload, or `enabled` status.
- `DELETE /api/cron/jobs/{id}` — Delete a cron job.
- `POST /api/cron/jobs/{id}/run` — Trigger immediate execution.

### JS/TS SDK (`padi.cron`)
```js
import PadiBase from 'padibase';

const padi = new PadiBase('http://127.0.0.1:8085');
await padi.admins.authWithPassword('admin@local', 'password123');

// Create a weekday JS Function cron job
await padi.cron.create({
  name: 'Weekday Summary Report',
  schedule: '0 1 * * 1-5', // 08:00 WIB Mon-Fri
  job_type: 'function',
  function_name: 'reports/daily_summary',
  function_payload: JSON.stringify({ channel: 'ops' }),
  enabled: true,
});
```
