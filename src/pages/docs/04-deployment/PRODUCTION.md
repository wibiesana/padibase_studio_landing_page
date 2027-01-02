# 🚀 Production Deployment & Optimization

Guidelines for running Padi Rust Framework in mission-critical production environments.

---

## 📋 Checklist

1. **Standalone Binary**:
   Copy the pre-compiled `padibase` binary to your production server directory:
   ```bash
   ./padibase serve --http 127.0.0.1:8085 --dir ./padi_data
   ```

2. **Environment Variables**:
   - Set `APP_ENV=production` and `APP_DEBUG=false`.
   - Set a strong, cryptographically secure string (min 32 chars) for `JWT_SECRET`.
   - Restrict `CORS_ALLOWED_ORIGINS` to your production frontend domain(s), and enable rate limits (`RATE_LIMIT_PER_MINUTE`, `AUTH_RATE_LIMIT_PER_MINUTE=15`).
   - If running with public user registration on local storage, set `STORAGE_MAX_TOTAL_MB` to bound disk usage.
   - Configure your production database URL via `DATABASE_URL`.

3. **Process Manager (Linux `systemd`):**
   Create `/etc/systemd/system/padibase.service`:
   ```ini
   [Unit]
   Description=PadiBase BaaS Server
   After=network.target

   [Service]
   Type=simple
   User=padibase
   Group=padibase
   WorkingDirectory=/opt/padibase
   ExecStart=/opt/padibase/padibase serve
   Restart=always
   RestartSec=3
   LimitNOFILE=65536

   [Install]
   WantedBy=multi-user.target
   ```
   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now padibase
   sudo systemctl status padibase
   sudo journalctl -u padibase -f
   ```

   **Windows Server (via NSSM):**
   ```powershell
   nssm install PadiBase "C:\padibase\padibase.exe" "serve"
   nssm set PadiBase AppDirectory "C:\padibase"
   nssm set PadiBase AppStdout "C:\padibase\logs\stdout.log"
   nssm set PadiBase AppStderr "C:\padibase\logs\stderr.log"
   nssm set PadiBase Start SERVICE_AUTO_START
   nssm start PadiBase
   ```

   **macOS (via `launchd`):**
   Create `~/Library/LaunchAgents/com.padibase.server.plist`:
   ```xml
   <?xml version="1.0" encoding="UTF-8"?>
   <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
   <plist version="1.0">
   <dict>
     <key>Label</key><string>com.padibase.server</string>
     <key>ProgramArguments</key>
     <array>
       <string>/opt/padibase/padibase</string>
       <string>serve</string>
     </array>
     <key>WorkingDirectory</key><string>/opt/padibase</string>
     <key>RunAtLoad</key><true/>
     <key>KeepAlive</key><true/>
     <key>StandardOutPath</key><string>/opt/padibase/stdout.log</string>
     <key>StandardErrorPath</key><string>/opt/padibase/stderr.log</string>
   </dict>
   </plist>
   ```
   ```bash
   launchctl load -w ~/Library/LaunchAgents/com.padibase.server.plist
   ```

4. **Reverse Proxy (Caddy, Nginx, or Apache):**

   **Caddy (`Caddyfile` — automatic Let's Encrypt HTTPS):**
   ```caddyfile
   api.yourdomain.com {
       reverse_proxy 127.0.0.1:8085 {
           flush_interval -1
       }
   }
   ```

   **Nginx (SSE-safe for `/api/realtime`):**
   Edit your Nginx virtual host (e.g. `/etc/nginx/sites-available/padibase.conf` on Ubuntu/Debian or `/etc/nginx/conf.d/padibase.conf` on RHEL/CentOS):
   ```nginx
   server {
       listen 80;
       server_name api.yourdomain.com;

       client_max_body_size 64M;

       # For SSE Real-time streaming (must disable buffering):
       location /api/realtime {
           proxy_pass http://127.0.0.1:8085;
           proxy_http_version 1.1;
           proxy_set_header Connection '';
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_buffering off;
           proxy_cache off;
           proxy_read_timeout 24h;
       }

       location / {
           proxy_pass http://127.0.0.1:8085;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```
   Validate and reload Nginx:
   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```

   > **Proxy IP Header Note:** Ensure nginx *appends* (`$proxy_add_x_forwarded_for`) rather than overwrites (`$remote_addr`) or forwards untrusted client values blindly. PadiBase reads `X-Forwarded-For` from the right according to `TRUST_PROXY_HOPS` (default `1` for a single nginx proxy; set `TRUST_PROXY_HOPS=2` and `TRUST_PROXY=true` when chaining e.g. Cloudflare → remote nginx). For `/api/realtime`, `proxy_buffering off;` is required so SSE events reach clients immediately instead of stalling in Nginx buffers.

   **Apache (enable `proxy`, `proxy_http`, `headers`; SSE-safe for `/api/realtime`):**
   ```apache
   <VirtualHost *:80>
       ServerName api.yourdomain.com

       ProxyPreserveHost On
       RequestHeader set X-Forwarded-Proto "https" env=HTTPS

       <Location "/api/realtime">
           ProxyPass http://127.0.0.1:8085/api/realtime flushpackets=on timeout=86400
           ProxyPassReverse http://127.0.0.1:8085/api/realtime
       </Location>

       ProxyPass / http://127.0.0.1:8085/
       ProxyPassReverse / http://127.0.0.1:8085/
   </VirtualHost>
   ```
   ```bash
   sudo a2enmod proxy proxy_http headers && sudo systemctl reload apache2
   sudo certbot --apache -d api.yourdomain.com
   ```

---

## 🌐 Multi-Node & Horizontal Scaling

When running multiple `padiBase` instances behind a Load Balancer with a shared **PostgreSQL / MySQL / MariaDB** database, configure the following `.env` variables:

```env
# 1. Cross-node Realtime SSE via Redis Pub/Sub & Redis Cache (`ctx.cache`)
#    No auth          : redis://127.0.0.1:6379
#    Password only    : redis://:your_password@127.0.0.1:6379
#    Username + pass  : redis://your_username:your_password@127.0.0.1:6379/0
#    TLS (cloud/etc.) : rediss://your_username:your_password@your-redis-host:6379
#    Note: URL-encode special chars in passwords (e.g. @ -> %40, : -> %3A, / -> %2F, # -> %23).
REDIS_URL=redis://127.0.0.1:6379
REDIS_CACHE_PREFIX=padibase:cache:
CACHE_SEARCH_TTL_SECS=0
REALTIME_REDIS_URL=redis://127.0.0.1:6379
REALTIME_REDIS_CHANNEL=padibase:realtime
REALTIME_CHANNEL_CAPACITY=4096
REALTIME_MAX_CONNECTIONS=1000

# 2. Shared Storage Directory (NFS/EFS) or S3-Compatible Object Storage
STORAGE_DRIVER=s3
S3_ENDPOINT=https://s3.ap-southeast-1.amazonaws.com
S3_BUCKET=my-padibase-bucket
S3_REGION=ap-southeast-1
S3_ACCESS_KEY=your-access-key
S3_SECRET_KEY=your-secret-key
S3_FORCE_PATH_STYLE=true
# Or keep STORAGE_DRIVER=local with a shared NFS/EFS mount:
# STORAGE_DIR=/mnt/nfs/padibase_storage

# 3. Cron Scheduler Coordination (atomic DB lock per job/minute in `_cron_locks`)
CRON_ENABLED=true
CRON_DISTRIBUTED_LOCK=true

# 4. RAM Metadata & Settings Cache TTL (auto-refresh `_collections` & `_params` across nodes)
SCHEMA_CACHE_TTL_SECS=30
```

| Variable | Default | Purpose |
|---|---|---|
| `REALTIME_REDIS_URL` | *(empty)* | Enables Redis Pub/Sub (`redis://[:pass@]host[:port][/db]`) so mutations on any node broadcast SSE events to clients connected to all nodes. |
| `REALTIME_REDIS_CHANNEL` | `padibase:realtime` | Redis Pub/Sub channel name shared by all nodes. |
| `REALTIME_CHANNEL_CAPACITY` | `4096` | In-memory Realtime SSE broadcast buffer size (clamped to `256..=65536`). Raise (e.g. `8192`) under bursty writes to reduce `lagged` / `resync` events. |
| `REALTIME_MAX_CONNECTIONS` | `1000` | Maximum concurrent `/api/realtime` SSE connections per node (returns `503` when exceeded). Raise according to CPU/RAM (e.g. `3000` on 2 vCPU / 4 GB RAM) and ensure OS `ulimit -n` / `LimitNOFILE` and reverse proxy `worker_connections` are set high enough. |
| `STORAGE_DIR` | `<data_dir>/storage` | Overrides local storage path so all nodes read/write the same shared volume (and also deploy `./padi_functions/` consistently via Git/CI-CD or shared mount). |
| `CRON_ENABLED` | `true` | Set `false` on worker nodes if you want only a dedicated node or external scheduler to execute cron jobs. |
| `CRON_DISTRIBUTED_LOCK` | `true` | Uses an atomic `PRIMARY KEY` lock in `_cron_locks` so each due cron job runs on **only one node** per minute. |
| `SCHEMA_CACHE_TTL_SECS` | `0` | Refreshes `_tables`, table metadata, relations, and `_params` RAM cache every *N* seconds (`0` = never expire for single-node setups). |

### Recommended Realtime SSE Sizing by Server Spec

These are conservative starting estimates for a single PadiBase node (exact limits depend on payload size, auth/permission rules, and concurrent REST traffic):

- **RAM rule of thumb**: ~`16–32 KB` per idle SSE connection (~`50 KB` with OS/TCP headroom). Keep ~50% of RAM free for the OS, database, and REST API traffic.
  - Formula: `max_connections ≈ ((total_ram_mb * 0.5) - 256) / 0.05`
- **CPU rule of thumb**: Idle keep-alive pings (every 15s) are negligible, but active writes evaluate each event against each connected subscriber (`N_connections × E_events_per_sec`). On busy workloads, CPU becomes the bottleneck before RAM.

| Server Spec | Light / mostly idle | Active writes (~5–20 events/s) | Suggested `REALTIME_MAX_CONNECTIONS` | Suggested `REALTIME_CHANNEL_CAPACITY` |
|---|---|---|---|---|
| **1 vCPU / 1 GB RAM** | ~1,500 – 3,000 | ~500 – 1,000 | `1000` (default) | `4096` |
| **2 vCPU / 4 GB RAM** | ~5,000 – 10,000 | ~2,000 – 4,000 | `3000` | `8192` |
| **4 vCPU / 8 GB RAM** | ~15,000 – 25,000 | ~5,000 – 10,000 | `8000` | `16384` |
| **8 vCPU / 16 GB RAM** | ~30,000 – 50,000 | ~10,000 – 20,000 | `15000` (or scale out + Redis) | `16384` – `32768` |

> **OS & Reverse Proxy Checklist:** On Linux, the default `ulimit -n` (`1024`) will cap connections before RAM or CPU runs out. Set `LimitNOFILE=65535` in your systemd unit, raise Nginx `worker_connections` accordingly, and keep `proxy_buffering off;` on `/api/realtime`.

---

## 🗄️ Optimal Deployment & Tuning by Database Engine

### Shared Production `.env` Baseline (All Databases)

```env
APP_ENV=production
APP_DEBUG=false
SCHEMA_PREWARM=true
SCHEMA_CACHE_TTL_SECS=0          # Single-node: 0 (zero overhead). Multi-node: 30
CACHE_SEARCH_TTL_SECS=5          # Optional: cache hot GET /api/{table} reads (e.g. 5–60s)
RATE_LIMIT_PER_MINUTE=300
AUTH_RATE_LIMIT_PER_MINUTE=15
ADMIN_2FA_SKIP_LOCAL=true        # Remote & proxied logins always enforce 2FA
TRUST_PROXY=true                 # Set true behind Nginx, Caddy, or Cloudflare
TRUST_PROXY_HOPS=1               # Increase if chained (e.g. 2 for Cloudflare -> Nginx)
```

> Always run the **release binary** (`padibase` from GitHub Releases or `cargo build --release`), keep `APP_DEBUG=false` (removes SQL profiler payload overhead — saves ~5% bandwidth and lowers jitter), and enable **Google Authenticator 2FA** on every superuser account in **Studio → Settings → Superusers**.

#### Recommended `CACHE_SEARCH_TTL_SECS` Values

Mutations made through PadiBase REST API / Studio UI / JS SDK (`create`, `update`, `delete`, `import`, batch writes) immediately invalidate that table's cached `GET /api/{table}` and `GET /api/{table}/all` entries.

| Value | Best For |
|---|---|
| **`10` – `15`s** | Safest choice when occasional writes happen via raw SQL, cron, or external DB clients (Navicat/DBeaver) |
| **`30`s** *(recommended)* | Best default for POS / SaaS apps where all CRUD goes through PadiBase API / JS SDK |
| **`60`s** | Very read-heavy workloads where data almost exclusively changes through PadiBase |
| **`0`** | Only when external apps frequently mutate the database directly outside PadiBase |

### 1. SQLite (Single-Node, Lightweight & Fastest Cold Read)
- **Best for:** Small-to-medium apps, single VPS, edge/desktop deployments, read-heavy workloads.
- **Keep `padi_data/` on local SSD/NVMe** (never NFS/SMB network mounts).
- **Recommended `.env`:**
  ```env
  DB_DRIVER=sqlite
  SQLITE_CACHE_SIZE_KB=16000     # 16–64 MB on 2–4 GB+ VPS (default: 8000)
  ```
- **Tips:**
  - WAL mode and `PRAGMA wal_checkpoint(TRUNCATE)` on graceful shutdown (`Ctrl+C` / `SIGTERM`) are built in.
  - Keep **only one** PadiBase process writing to the same `data.db` file.
  - Schedule daily automated backups via **Studio → Settings → Backups**.

### 2. MariaDB / MySQL (Multi-Node Ready, High Concurrency POS / SaaS)
- **Best for:** Multi-tenant SaaS/POS, concurrent writes, horizontal scaling across multiple PadiBase instances.
- **Recommended server config (`my.cnf` / `50-server.cnf` for 4 GB VPS):**
  ```ini
  [mysqld]
  innodb_buffer_pool_size = 1G       # ~25–50% of RAM (dedicated DB: up to 70%)
  innodb_log_file_size = 256M
  innodb_flush_log_at_trx_commit = 1 # Full ACID durability (2 = faster writes, slight risk on OS crash)
  max_connections = 200
  tmp_table_size = 64M
  max_heap_table_size = 64M
  ```
- **Tips:**
  - Connect over `127.0.0.1` / private VPC network (never expose port `3306` publicly).
  - Use explicit `relation` fields and composite `"indexes"` in migrations (especially `(tenant_id, store_id, created_at)`).
  - Use `CACHE_SEARCH_TTL_SECS=5`–`60` (or Redis `REDIS_URL`) for hot lookup tables (`banks`, `branches`, `settings`, `products`).
  - Back up with `mariadb-dump` / `mysqldump --single-transaction`.

### 3. PostgreSQL (Strict Integrity, Analytics & Enterprise Multi-Node)
- **Best for:** Complex relational queries, strict typing, JSONB/reporting workloads, enterprise multi-node clusters.
- **Recommended server config (`postgresql.conf` for 4 GB VPS):**
  ```ini
  shared_buffers = 1GB               # ~25% of RAM
  effective_cache_size = 2560MB      # ~60–70% of RAM
  work_mem = 16MB
  maintenance_work_mem = 128MB
  max_connections = 200
  wal_buffers = 16MB
  checkpoint_completion_target = 0.9
  random_page_cost = 1.1             # For SSD / NVMe
  ```
- **Tips:**
  - Keep port `5432` bound to localhost or private VPC only.
  - Pair with **PgBouncer** if scaling to many PadiBase instances.
  - Use `pg_dump -Fc` / `pg_restore` for full backups including indexes, constraints, and sequences.

---

## 🛡️ CLI Commands: Production vs Development

For security, PadiBase enforces environment guards on destructive or developer-only CLI commands:

| Command | Allowed Environment | Behavior / Safety Guard |
|---|---|---|
| `padiBase serve` | **Dev & Prod** | Refuses to start in production if `JWT_SECRET` is weak (`< 32` chars). |
| `padiBase version` | **Dev & Prod** | Read-only version check. |
| `padiBase init` | **Initial Setup** | Allowed when `.env` does not exist; overwriting an existing `.env` is **blocked** when `APP_ENV=production`. |
| `padiBase admin create` | **Dev & Prod** | Creates or updates a super admin account. |
| `padiBase role list\|add\|remove` | **Dev & Prod** | Manages RBAC roles in `_params` (built-in `admin` role cannot be removed). |
| `padiBase resource get\|set` | **Dev & Prod** | Configures exposed fields and embedded relation mode (`disabled`, `all`, or `custom`) for a table. |
| `padiBase cron list\|add\|enable\|disable\|remove\|run` | **Dev & Prod** | Manages scheduled jobs; verify SQL/JS target before running `cron run` in production. |
| `padiBase storage info\|list\|read` | **Dev & Prod** | Read-only inspection of storage buckets and files (supports local & S3). |
| `padiBase api-collection` | **Dev Only** | **Blocked in Prod** (`Env::is_development()`); prevents accidental API schema export on prod servers. |
| `padiBase auth` | **Dev Only** | **Blocked in Prod** (`Env::is_development()`); manages `_tables.options.authOptions` (including `--skip-for-oauth2`). |
| `padiBase email` | **Dev Only** | **Blocked in Prod** (`Env::is_development()`); manages `email_templates` (`show`, `set`, `reset`). |
| `padiBase migrate` / `migrate make` | **Dev Only** | **Blocked in Prod** (`Env::is_development()`). |
| `padiBase seed` / `mock` | **Dev Only** | **Blocked in Prod** (`Env::is_development()`); `--fresh` clears existing rows before seeding. |

> **Admin UI & `.agents/` in Production:** Set `ADMIN_UI_ENABLED=false` (or restrict `ADMIN_ALLOWED_IPS`) in `.env` if you do not want `/_padibase` exposed publicly, and ensure `.agents/` is not served via static web roots.

> **Hosting a Public SPA (`padi_public`) or Separate Host:** To serve your frontend build directly from PadiBase at `/`, enable `PADI_PUBLIC_ENABLED=true` during first-run console setup or in `.env`, then place your compiled `dist/` output (with `index.html`) inside `./padi_public` (or a custom `PADI_PUBLIC_DIR`). When `PADI_PUBLIC_ENABLED=true` and `index.html` is not yet present, PadiBase automatically creates a lightweight *"Under Development"* `index.html` placeholder without overwriting existing files. `/` will never auto-redirect to `/_padibase/`—the Admin UI is only reachable when `/_padibase/` is explicitly requested. Alternatively, host your frontend on Vercel, Netlify, Cloudflare Pages, shared hosting, or another server, point its API base URL to your PadiBase server (e.g. `https://api.yourdomain.com`), and add that origin to `CORS_ALLOWED_ORIGINS`.

---

## 💾 Backup & Restore Guide (SQLite vs MySQL / MariaDB / PostgreSQL)

PadiBase Studio provides **Settings → Backups** (`POST /api/backups`) to create portable `.zip` backup archives containing your database snapshot, physical `storage/` files, and `manifest.json`.

### How Backup Works by Database Engine

| Engine | Studio Backup (`Create Backup Now`) | Studio One-Click Restore | Recommended Production Practice |
|---|---|---|---|
| **SQLite** | Atomic online snapshot (`PRAGMA wal_checkpoint` + `VACUUM INTO data.db`) + `storage/` | **Supported** (`.zip` or `.db`) | Schedule daily backups, download off-server, and restart server after restore. |
| **PostgreSQL** | Streamed logical JSON snapshot (`database.json`) + `storage/` | **Not supported** from UI | Use `pg_dump -Fc` / `pg_restore` for full SQL restore (indexes, constraints, sequences). |
| **MySQL / MariaDB** | Streamed logical JSON snapshot (`database.json`) + `storage/` | **Not supported** from UI | Use `mysqldump` / `mariadb-dump` for full SQL restore and point-in-time recovery. |

### Native Backup Commands for Non-SQLite Databases

```bash
# PostgreSQL (compressed custom format)
pg_dump -Fc -h 127.0.0.1 -U postgres -d padibase -f padibase_$(date +%F).dump
# Restore:
pg_restore -h 127.0.0.1 -U postgres -d padibase --clean --if-exists padibase_2026-12-17.dump

# MySQL / MariaDB
mysqldump -h 127.0.0.1 -u root -p --single-transaction --routines --triggers padibase > padibase_$(date +%F).sql
# Restore:
mysql -h 127.0.0.1 -u root -p padibase < padibase_2026-12-17.sql
```

### What You Should Always Do (Best Practices)
1. **Follow the 3-2-1 Rule**: Keep 3 copies of your data on 2 different media, with at least 1 copy stored off-site (e.g. S3/R2 bucket or another server) — never leave backups only on the same disk as production.
2. **Back Up `.env`, `padi_functions/`, & `storage/`**: Database dumps alone do not include your `JWT_SECRET`, custom JS functions, or uploaded media files (unless using Studio's `.zip` bundle or S3 bucket versioning).
3. **Test Your Restores**: Periodically test restoring your backup in a staging environment to verify archive integrity.
4. **Secure `.zip` & `.dump` Files**: Backup archives contain sensitive user data (`password_hash`, emails, tokens) — store them encrypted or in private buckets with restricted access.
