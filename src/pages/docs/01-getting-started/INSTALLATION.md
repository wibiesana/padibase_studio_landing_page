# 📦 Installation & Binary Execution — PadiBase Studio

**PadiBase Studio** is distributed as a **single, self-contained executable binary** with the embedded Studio web dashboard (`/_padibase/`). **No compilation, SDKs, or external runtimes are required.**

---

## 📋 System Requirements

- **Operating System (Pre-compiled binaries available):**
  - Windows (`x86_64` / `arm64`)
  - Linux (`x86_64` / `arm64`)
  - macOS (`x86_64` Intel / `arm64` Apple Silicon)
- **Database (One of the following):**
  - **SQLite** (Default — embedded high-performance WAL mode in `./padi_data`, zero configuration needed)
  - **PostgreSQL 12+**
  - **MySQL / MariaDB 5.7+ / 8.0+**

---

## 🛠️ Download & Run the Pre-built Binary

Download the latest archive from **[GitHub Releases](https://github.com/wibiesana/padi_baas/releases)**:

| Operating System | Architecture | File to Download |
|---|---|---|
| **Windows** | x64 (Intel/AMD) | `padibase-vX.Y.Z-windows-x86_64.zip` |
| **Windows** | ARM64 | `padibase-vX.Y.Z-windows-arm64.zip` |
| **Linux** | x64 (Intel/AMD) | `padibase-vX.Y.Z-linux-x86_64.tar.gz` |
| **Linux** | ARM64 | `padibase-vX.Y.Z-linux-arm64.tar.gz` |
| **macOS** | Apple Silicon (M1–M4) | `padibase-vX.Y.Z-macos-arm64.tar.gz` |
| **macOS** | Intel | `padibase-vX.Y.Z-macos-x86_64.tar.gz` |

### 1. Windows (PowerShell)
```powershell
Expand-Archive padibase-v0.1.6-windows-x86_64.zip -DestinationPath .\padibase
cd .\padibase
.\padibase.exe serve
```

### 2. Linux / macOS
```bash
tar -xzf padibase-v0.1.6-linux-x86_64.tar.gz
chmod +x ./padibase
./padibase serve
```

> **macOS Gatekeeper:** If macOS blocks the downloaded binary, run `xattr -d com.apple.quarantine ./padibase` once.

### 3. Verify Checksum (Optional)
Each GitHub Release includes `SHA256SUMS.txt`:
```bash
# Linux / macOS
sha256sum -c SHA256SUMS.txt --ignore-missing
```
```powershell
# Windows (PowerShell)
Get-FileHash .\padibase-v0.1.6-windows-x86_64.zip -Algorithm SHA256
```

---

## ⚙️ Connecting to External Databases

You can connect directly to PostgreSQL, MySQL, or MariaDB using the `--db-url` flag or via `.env`:

```bash
# PostgreSQL
./padibase serve --db-url "postgres://postgres:password@127.0.0.1:5432/padibase"

# MySQL / MariaDB
./padibase serve --db-url "mysql://root:secret@127.0.0.1:3306/padibase"
```

Sample `.env` file placed next to the binary:
```env
APP_ENV=development
APP_HOST=127.0.0.1
APP_PORT=8085

# Database Driver: sqlite | mysql | mariadb | pgsql | postgres
DB_DRIVER=sqlite
DB_DATABASE=padi_data/padi.db

# JWT Configuration (Minimum 32 characters)
JWT_SECRET=your-secure-random-secret-key-at-least-32-chars
JWT_ALGORITHM=HS256
JWT_EXPIRATION=24

CORS_ALLOWED_ORIGINS=*
```

---

## 🔐 First-Run Superuser Setup

Once the server is running:
1. Open your browser and visit: **`http://127.0.0.1:8085/_padibase/`**
2. The system detects if any admin exists. If not, the **"Create First Superuser"** wizard is displayed.
3. Enter your Email and Password (min 8 characters) to log in.

You can also create an admin via the binary CLI:
```bash
./padibase admin create admin@example.com "my_secure_password_123"
```

---

## 📑 Export Postman v2.1 Collection

Generate ready-to-import API collections for Postman, Insomnia, Thunder Client, Bruno, or VS Code REST Client:
```bash
./padibase api-collection --force
```

---

## 🔄 Updating PadiBase (`padibase update`)

Check for newer releases on GitHub (`wibiesana/padi_baas`), back up the current binary, and install the latest version automatically:

```bash
# Check if a newer version is available without installing
padiBase update --check

# Download, back up current executable (.bak), extract, and replace with the latest version
padiBase update

# Force re-download and replace even if already on the latest version
padiBase update --force
```

> **Automatic Backup:** Before replacing the binary, PadiBase saves a backup next to your executable (e.g., `padiBase.v0.1.1.bak.exe` on Windows or `padiBase.v0.1.1.bak` on Linux/macOS).
