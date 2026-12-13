# möbius ∞

**möbius** is a **100% local, trilingual (English · German · Italian), zero-AI, zero-cloud** Progressive Web App (PWA) for athletes to turn their club's weekly training-plan PDF into an interactive calendar, surface free recovery windows, schedule personal appointments (including recurring weekly routines) and to-dos via a rule-based chat, export `.ics` calendars, and receive local desktop/browser reminders.

Everything is **processed and stored strictly on your local computer** (`127.0.0.1` / `localhost`) — no data, PDFs, or notifications are ever transmitted to external servers.

For full architectural rationale, design tokens, and domain rules, see [decision.md](./decision.md).

---

## 100% Local Guarantee & Key Improvements Over `trainingswoche`

1. **Strictly Local Processing & Storage (`moebius/config.py`, `moebius/main.py`, `run.py`)**:
   - Both the HTTP server and MySQL client are hard-locked to loopback addresses (`127.0.0.1`, `::1`, `localhost`) and reject public/LAN bindings or remote database hosts.
   - Replaces external Apple/Google/Mozilla Web Push relays with a **100% local notification queue** (`local_notifications`) delivered directly via the local browser/Service Worker.
   - Enforces a strict `Content-Security-Policy` (`default-src 'self'; connect-src 'self'`) with local system fonts and pure-Python generated icons—zero CDNs or outbound requests.
2. **Local MySQL 8.0+ with Connection Pooling + Automatic Local-Disk Fallback (`schema.sql`, `moebius/db.py`)**:
   - Uses a thread-safe `PyMySQL` connection pool (`InnoDB`, `utf8mb4_unicode_ci`, `FOREIGN KEY ... ON DELETE CASCADE`) reusing `1` connection per HTTP request.
   - If a local MySQL daemon is not running on `127.0.0.1:3306`, `run.py` automatically falls back to persisting all data locally on disk in `./data/moebius_local.json` (`0600` permissions).
3. **Single Source of Truth for Block Grouping (`moebius/schedule.py`)**:
   - Eliminates duplicated Python/JS block-merging logic. `/api/state` computes day blocks, free windows, and weekly load stats once on the backend.
4. **Non-Blocking FastAPI & Instant Session Revocation (`token_version`)**:
   - Synchronous DB handlers execute in FastAPI's worker threadpool while PDF parsing runs in `asyncio.to_thread`.
   - Optional local multi-user login (`--auth`) uses PBKDF2-HMAC-SHA256 (`310,000` rounds) and `users.token_version` for instant session revocation without restarting.
5. **Trilingual (EN + DE + IT) UI, PDF Parser, Recurring Chat & `.ics` Export**:
   - Live **English / Deutsch / Italiano** UI switcher (one-tap `EN / DE / IT` pill in the top header or in Settings).
   - Fixes the `testspiel` classification bug and half-day divider threshold while supporting **English, German, and Italian** 7-column PDFs (`Monday..Sunday`, `Montag..Sonntag`, `Lunedì..Domenica`).
   - Rule-based trilingual chat supports **weekly recurring personal entries** (`"Every Tuesday 19:00 yoga"` / `"Jeden Dienstag 19 Uhr Yoga"` / `"Ogni martedì alle 19 yoga"`) with one-tap series undo.
   - Exports standard RFC 5545 `.ics` files (`GET /api/calendar.ics`) and adds a **Weekly Load Strip** + **Light / Dark / Auto** themes.

---

## Tech Stack

- **Backend:** Python 3.10+, FastAPI, Uvicorn, PyMySQL, Cryptography, pdfplumber, pypdfium2, itsdangerous
- **Database:** Local MySQL 8.0+ on `127.0.0.1` (`schema.sql`), with local disk JSON fallback (`./data/moebius_local.json`)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (`app.js`), Offline Service Worker (`sw.js`), Web App Manifest (`manifest.webmanifest`)

---

## Project Structure

```text
möbius/
├── decision.md                 # Architecture, local privacy & design system decisions
├── readme.md                   # Local setup, configuration & usage guide
├── schema.sql                  # Local MySQL 8.0+ DDL (InnoDB, utf8mb4, foreign keys)
├── requirements.txt            # Pinned Python dependencies
├── run.py                      # Localhost-locked launcher CLI
├── moebius/
│   ├── config.py               # Loopback-validated runtime configuration
│   ├── db.py                   # Pooled local MySQL + local-disk JSON repository
│   ├── auth.py                 # PBKDF2-HMAC-SHA256 (310k rounds) password hashing
│   ├── schedule.py             # Single-source block grouping, free slots & load stats
│   ├── pdf_parser.py           # Local in-memory bilingual EN/DE PDF schedule parser
│   ├── chat.py                 # Local bilingual EN/DE rule-based chat & recurrence
│   ├── ical.py                 # Local RFC 5545 .ics calendar exporter
│   ├── scheduler.py            # Local reminder & evening preview scheduler
│   ├── icons.py                # Pure-Python stdlib Möbius ∞ PNG icon generator
│   ├── account.py              # Local CLI account manager
│   ├── backup.py               # Local zip snapshot backup (14-archive retention)
│   ├── template_pdf.py         # Generates EN/IT/DE vector PDF schedule templates
│   ├── main.py                 # Loopback-locked FastAPI app & security middleware
│   └── static/
│       ├── index.html          # PWA HTML5 shell
│       ├── style.css           # Light/Dark CSS token design system
│       ├── app.js              # Vanilla JS SPA client & local notifications
│       ├── sw.js               # Offline Service Worker
│       └── manifest.webmanifest
├── docs/                       # €0 GitHub Pages Site (https://komplexitaet.online)
│   ├── CNAME                   # Custom domain binding: komplexitaet.online
│   ├── .nojekyll               # Disables Jekyll processing on GitHub Pages
│   ├── index.html              # Main landing page at https://komplexitaet.online/
│   └── moebius/                # Secondary PWA route at https://komplexitaet.online/moebius/
│       ├── index.html          # Standalone PWA shell
│       ├── style.css           # Light/Dark CSS token design system
│       ├── db.js               # On-device IndexedDB persistence & .json backup/restore
│       ├── engine.js           # Client-side schedule, EN/DE/IT chat & .ics engine
│       ├── pdf-parser.js       # In-browser spatial & color PDF schedule parser
│       ├── billing.js          # Paddle Billing v2 overlay checkout & Pro entitlements
│       ├── app.js              # Serverless PWA UI controller
│       ├── sw.js               # Offline-first Service Worker (scoped to /moebius/)
│       ├── vendor/             # Self-hosted Mozilla pdf.js (zero external CDNs)
│       └── templates/          # Sample EN/IT/DE weekly PDFs for 1-tap testing
├── templates/                  # Ready-to-upload EN/IT/DE PDFs & editable HTML template
└── tests/                      # Automated Python + Node.js verification suite
```

---

## Deploy for €0 on GitHub Pages (`https://komplexitaet.online/moebius`)

- `docs/index.html` serves the root landing page at **`https://komplexitaet.online/`**.
- `docs/moebius/` serves the **möbius** PWA on the secondary route **`https://komplexitaet.online/moebius`** (with its Service Worker and manifest isolated strictly to `/moebius/`).

### Step 1 — Push Repository to GitHub
Create a new repository on GitHub (e.g. `moebius`), then run in PowerShell inside this folder:

```powershell
git init
git add .
git commit -m "Initial release of moebius PWA"
git branch -M main
git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/moebius.git
git push -u origin main
```

### Step 2 — Enable GitHub Pages from `/docs`
1. Open your repository on GitHub → **Settings** → **Pages** (left sidebar).
2. Under **Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** select **`main`** and folder **`/docs`**, then click **Save**.
3. Because `docs/CNAME` already contains `komplexitaet.online`, GitHub automatically configures your custom domain.

### Step 3 — Point `komplexitaet.online` DNS to GitHub Pages
Log in to the domain registrar where you bought **`komplexitaet.online`**, open **DNS Records**, remove any default parking `A` records for `@`, and add GitHub Pages' official records:

| Type | Host / Name | Value / Target |
| :--- | :--- | :--- |
| **`A`** | `@` | `185.199.108.153` |
| **`A`** | `@` | `185.199.109.153` |
| **`A`** | `@` | `185.199.110.153` |
| **`A`** | `@` | `185.199.111.153` |
| **`CNAME`** | `www` | `<YOUR_GITHUB_USERNAME>.github.io` |

*(Optional IPv6 `AAAA` records for `@`: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`.)*

### Step 4 — Enforce HTTPS & Install on Phone
1. Wait 5–30 minutes for DNS propagation, return to **GitHub → Settings → Pages**, verify the DNS check is green, and check **Enforce HTTPS**.
2. Open **`https://komplexitaet.online/moebius`** on your iPhone (Safari → *Share* → *Add to Home Screen*) or Android/Desktop (Chrome → *Install App*).
3. Use **Settings → Export Device Backup (`.json`)** anytime to back up or transfer your local schedule between devices.

---

## Local Desktop Setup & Quickstart (Python + MySQL Edition)

### 1. Create Virtual Environment & Install Dependencies

```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
```

### 2. Option A: Run with Local MySQL 8.0+ (`127.0.0.1`)

Create a local MySQL database and user on your computer:

```sql
CREATE DATABASE IF NOT EXISTS moebius CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'moebius'@'127.0.0.1' IDENTIFIED BY 'your-local-password';
GRANT ALL PRIVILEGES ON moebius.* TO 'moebius'@'127.0.0.1';
FLUSH PRIVILEGES;
```

Start **möbius** against your local MySQL server (`schema.sql` is applied automatically on startup):

```powershell
$env:MOEBIUS_DB_USER = "moebius"
$env:MOEBIUS_DB_PASSWORD = "your-local-password"
.\.venv\Scripts\python.exe run.py --engine mysql --port 8740
```

### 3. Option B: Run Immediately Without a Local MySQL Daemon (Local Disk File)

If MySQL is not installed on your machine yet, simply run:

```powershell
.\.venv\Scripts\python.exe run.py --port 8740
```

`run.py` detects whether local MySQL is listening on `127.0.0.1:3306`; if not, it automatically stores all your plans, events, to-dos, and settings locally on disk in `./data/moebius_local.json`.

Open `http://127.0.0.1:8740` in your browser.

---

## Environment Variables (All Local)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `MOEBIUS_DB_ENGINE` | `mysql` | `mysql` (local MySQL on `127.0.0.1`), `file` (`./data/moebius_local.json`), or `memory` (tests) |
| `MOEBIUS_DB_HOST` | `127.0.0.1` | Loopback MySQL host (`127.0.0.1`, `::1`, or `localhost` **only**—remote hosts are rejected) |
| `MOEBIUS_DB_PORT` | `3306` | Local MySQL port |
| `MOEBIUS_DB_USER` | `moebius` | Local MySQL username |
| `MOEBIUS_DB_PASSWORD` | `""` | Local MySQL password |
| `MOEBIUS_DB_NAME` | `moebius` | Local MySQL database name |
| `MOEBIUS_AUTH` | `0` | Set `1` (or pass `--auth`) to require local password login on shared computers |
| `MOEBIUS_TIMEZONE` | `Europe/Berlin` | Local IANA timezone for reminders and free-time cutoffs |
| `MOEBIUS_DATA_DIR` | `./data` | Local folder for `moebius_local.json`, `.session_secret`, and `backups/` |

---

## Local Account Management & Local Backups

If you enable local password protection (`--auth` / `MOEBIUS_AUTH=1`) on a shared computer:

```powershell
.\.venv\Scripts\python.exe -m moebius.account create mirko
.\.venv\Scripts\python.exe -m moebius.account password mirko
.\.venv\Scripts\python.exe -m moebius.account tier mirko pro
.\.venv\Scripts\python.exe -m moebius.account list
.\.venv\Scripts\python.exe -m moebius.account delete mirko
```

Create a compressed local `.zip` backup in `./data/backups/` (keeps the latest 14 snapshots):

```powershell
.\.venv\Scripts\python.exe -m moebius.backup
```

---

## Trilingual Chat Examples (EN · DE · IT — No AI)

- **Schedule an event:** `"Tomorrow 10 to 11 recovery run"` / `"Morgen 10 bis 11 Uhr laufen"` / `"Domani dalle 10 alle 11 corsa"`
- **Auto-find a free window:** `"Run for 60 min on Thursday"` / `"Donnerstag 1 Stunde laufen"` / `"Fisioterapia per un'ora e mezza giovedì"`
- **Weekly recurring series:** `"Every Tuesday 19:00 yoga"` / `"Jeden Dienstag 19 Uhr Yoga"` / `"Ogni martedì alle 19 yoga"`
- **Add a to-do:** `"Todo pack recovery boots tomorrow"` / `"To-do Schuhe einpacken"` / `"Promemoria preparare scarpe domani"`
- **Ask about free time:** `"When am I free on Thursday?"` / `"Wann habe ich Donnerstag frei?"` / `"Quando sono libero giovedì?"`
- **Ask about upcoming sessions:** `"When is the next match?"` / `"Wie sieht meine Woche aus?"` / `"Quando è la prossima partita?"`
- **Delete personal entry:** `"Delete yoga"` / `"Lösche Laufen morgen"` / `"Cancella corsa domani"`

---

## möbius Standard vs. möbius Pro & Paddle Billing v2 Setup

- **möbius Standard (Free):** Trilingual weekly PDF parser, daily merged blocks, free recovery windows, rule-based chat, single-week load strip, and single-week `.ics` export.
- **möbius Pro:**
  1. **6-Week Training-Load Trend Chart** in the *Week* tab (interactive Club + Personal hours bars across 6 weeks).
  2. **Custom Club PDF Template Profiles** in the *Plan* tab (custom `keyword=category` rules, custom default training minutes, and `auto_mute` keywords).
  3. **Batch `.ics` Calendar Export** (4-week or full-schedule range, Club/Personal filter, and `15 min` / `30 min` native `VALARM` calendar alerts).

To enable live or sandbox **Paddle Billing v2** checkout on `https://komplexitaet.online/moebius`, open `docs/moebius/billing.js` and fill in `PADDLE_CONFIG`:

```javascript
var PADDLE_CONFIG = {
  environment: "sandbox", // switch to "production" when going live
  clientToken: "test_...", // Paddle -> Developer Tools -> Authentication -> Client-side tokens
  proPriceId: "pri_..."    // Paddle -> Catalog -> Products -> möbius Pro -> Price ID
};
```

---

## Running Tests

```powershell
.\.venv\Scripts\python.exe -m pytest -v tests
```
