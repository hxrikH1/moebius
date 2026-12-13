# möbius — Architecture & Product Decisions

**Project:** `möbius` (100% Local Athlete Weekly Schedule & Recovery Loop PWA)  
**Date:** 2026-12-11  
**Stack:** Python (FastAPI), Local MySQL 8.0+ (`127.0.0.1`), HTML5, CSS3, Vanilla JavaScript (SPA + Offline Service Worker + Local Notifications), JSON (`manifest.webmanifest`)

---

## 1. Vision & 100% Local Privacy Guarantee

Athletes live in a continuous 7-day cycle: every Sunday a club schedule arrives as a PDF (often marked confidential / internal), training and match blocks lock down parts of the week, recovery and personal life happen in the gaps, and the next Sunday the loop seamlessly repeats—like a **Möbius strip**.

**möbius** is engineered as a **strictly 100% local-only** Progressive Web App:
- **Zero Cloud / Zero Outbound Network:** PDF extraction, natural-language chat parsing, schedule grouping, `.ics` export, and reminder scheduling run entirely on your own machine (`127.0.0.1` / `localhost`).
- **Loopback-Locked Storage:** `moebius/config.py` and `moebius/db.py` hard-enforce that MySQL connections target loopback addresses (`127.0.0.1`, `::1`, `localhost`) and reject remote database hosts. If a local MySQL daemon is not running, `run.py` automatically persists data locally on disk in `./data/moebius_local.json` (`0600` permissions).
- **Local-Only Notifications:** Instead of sending notification payloads through external Apple/Google/Mozilla Web Push servers, `moebius/scheduler.py` queues reminders in the local database (`local_notifications`) and displays native OS/browser notifications directly from `localhost`.
- **Loopback-Locked HTTP Server:** Both `run.py` and `local_security_gate` in `moebius/main.py` reject non-loopback bind addresses (`0.0.0.0`), non-local `Host` headers, and non-loopback peer IPs.

---

## 2. Key Improvements Over `trainingswoche`

| Area | Original Pain Point (`trainingswoche`) | `möbius` Decision & Upgrade |
| :--- | :--- | :--- |
| **Data Residency & Privacy** | Hosted on a remote VPS via Cloudflare Tunnel; sent push payloads through external Apple/Google Web Push relays. | **100% Local Processing & Storage**: Loopback-locked HTTP server, loopback-locked MySQL (`127.0.0.1`) + local disk fallback, and 100% local OS/browser notifications with zero external network calls. |
| **Database** | Opened 5+ separate SQLite connections (re-running `PRAGMA journal_mode=WAL`) per `/api/alles` request. | **Local MySQL 8.0+ (`InnoDB`, `utf8mb4`)** with strict `FOREIGN KEY ... ON DELETE CASCADE`, secondary indexes, and a thread-safe connection pool (`moebius/db.py`) reusing a single connection per HTTP request. |
| **Block Grouping Drift** | Block-merging rules were duplicated in Python (`kalender.karten`) and JS (`app.js:bloecke`), risking UI vs. reminder mismatch. | **Single Source of Truth**: Python (`moebius/schedule.py`) computes day blocks, workload metrics, and free slots once and returns them in `/api/state`. Frontend renders server-computed blocks directly. |
| **Async Event-Loop Safety** | `async def` FastAPI routes called synchronous DB queries directly on the event loop, blocking concurrent requests. | Synchronous DB-bound routes use FastAPI `def` worker threadpool execution; CPU-heavy PDF parsing runs via `asyncio.to_thread` with a 60s timeout. |
| **Session Revocation** | Deleting `.sitzungsschluessel` logged out *every* user globally and required a manual server restart. | **Per-user `token_version`** column in MySQL `users`. Password resets increment `token_version`, revoking old cookies for that user **instantly** without restarting. |
| **Asset Cache Busting** | Manual `?v=4` and `SCHALE = "plan-v4"` edits across HTML and `sw.js`. | **Automatic SHA-256 asset hashing** at startup: `main.py` injects the live static bundle hash into `/` and `/sw.js` automatically. |
| **PDF Parser Bugs & Locale** | Contradictory regex (`testspiel` matched and excluded simultaneously), double-border divider threshold (`1.3×`), and German-only headers. | Cleaned classification pipeline & `0.75×` divider detection in `moebius/pdf_parser.py` supporting **English, German, and Italian** weekdays, headers, 12h/24h times, and meeting times (`Meet` / `Treff` / `Ritrovo`). |
| **Chat, UI Locale & Recurrence** | German-only UI and regex chat; rejected recurring personal entries (`"Wiederholungen kann ich noch nicht"`). | **Trilingual EN + DE + IT UI and deterministic chat** (`moebius/chat.py`, `app.js`) supporting one-tap `EN/DE/IT` UI switching, free-slot auto-placement, conflict resolution, to-dos, **and weekly recurring personal entries**. |
| **Calendar Bridge** | No connection to local calendar apps. | **RFC 5545 `.ics` export** (`GET /api/calendar.ics`) for local import into Apple Calendar, Outlook, or Thunderbird. |
| **Visual Theme & Analytics** | Forced light-only UI with no weekly load overview. | Crisp **Daylight Clarity** default with **Night Recovery** dark mode toggle, plus a **Weekly Load Strip** showing Club Hours, Personal Hours, and Free Recovery Windows. |

---

## 3. Technology Stack & Language Boundaries

1. **Python 3.10+** (`moebius/`, `run.py`, `tests/`):
   - `FastAPI` + `Uvicorn` bound strictly to `127.0.0.1` / `localhost`.
   - `PyMySQL` + `cryptography` for local MySQL 8.0+ connectivity.
   - `pdfplumber` + `pypdfium2` for local in-memory spatial & color-aware PDF table extraction.
   - `itsdangerous` for signed `SameSite=Strict` local session cookies.
   - Pure-stdlib (`zlib`, `struct`, `math`) PNG icon generator (`moebius/icons.py`).
2. **MySQL 8.0+** (`schema.sql`):
   - `InnoDB` engine, `utf8mb4_unicode_ci` collation on `127.0.0.1`.
   - Tables: `users`, `plans`, `events`, `todos`, `local_notifications`, `sent_notifications`, `muted_titles`, `login_attempts`.
3. **HTML5 & CSS3** (`moebius/static/index.html`, `moebius/static/style.css`):
   - System font stack (zero external Google Fonts requests), tabular numerals, touch targets $\ge 44\text{ px}$, and light/dark palettes.
4. **Vanilla JavaScript & JSON** (`moebius/static/app.js`, `moebius/static/sw.js`, `moebius/static/manifest.webmanifest`):
   - Strict DOM node creation (`createTextNode` / `createElement`), offline Service Worker cache, `localStorage` state snapshot, and local desktop/browser notifications.

---

## 4. Scheduling & Domain Rules (`moebius/schedule.py`)

1. **Missing End Times**:
   - Events without explicit end times run until the next event on the same day, capped at category defaults (`training`: `90 min` configurable, `match`: `120 min`, `u23`: `120 min`, `team`: `45 min` / `30 min` activation, `meal`: `45 min` / `60 min` brunch, `travel`: `240 min`, `club`: `60 min`, `individual`/`personal`: `60 min`).
2. **Block Grouping ("One Card = One Local Reminder")**:
   - Consecutive club events with a gap $\le \min(30\text{ min}, \text{min\_free\_minutes} - 1)$ merge into one expandable **Block Card**, titled and colored after its highest-priority event (`match > training > individual > personal > club > u23 > travel > team > meal`).
   - **Match-Day Rule**: All club events prior to final whistle merge into a single match-day block.
   - **Personal & U23 Isolation**: Personal entries and U23 events always form standalone cards.
3. **Free Recovery Windows**:
   - Computed within `[day_start, day_end]` (default `08:00–22:00`) for gaps $\ge \text{min\_free\_minutes}$ (default `45 min`), annotated when away return travel or untimed half-day sessions apply.

---

## 5. Local Security Posture

- **Zero External Network Calls**: Strict `Content-Security-Policy` (`default-src 'self'; connect-src 'self'`) in both the GitHub Pages PWA (`docs/index.html`) and local desktop server (`moebius/main.py`) prevents external scripts, fonts, CDNs, or data exfiltration.
- **Loopback Enforcement (Desktop Edition)**: `assert_local_host()` blocks non-loopback DB hosts and HTTP bind addresses; `local_security_gate` rejects non-loopback HTTP requests with `403`.
- **On-Device Storage (GitHub Pages Edition)**: All plans, personal entries, and to-dos live strictly inside the user's browser `IndexedDB` (`moebius_local_pwa`)—GitHub Pages serves only the static application shell.

---

## 6. Dual Deployment Architecture: Local Desktop Server & €0 GitHub Pages (`docs/`)

To support hosting at **`https://komplexitaet.online`** for **€0/month** while keeping **100% of schedule processing and data strictly on the athlete's own device**, `möbius` provides two synchronized runtime modes in the same repository:

1. **Serverless GitHub Pages PWA (`docs/`) — For `https://komplexitaet.online` (€0 Forever)**:
   - Served statically by GitHub Pages from `/docs` with `docs/CNAME` (`komplexitaet.online`) and `.nojekyll`.
   - **In-Browser PDF Extraction (`docs/pdf-parser.js` + `docs/vendor/pdf.min.mjs`)**: Bundles Mozilla `pdf.js` locally inside `docs/vendor/` (zero external CDN calls, cached offline by `docs/sw.js`). Reads word coordinates, RGB/CMYK fill colors, and horizontal morning/afternoon divider paths directly in the browser.
   - **On-Device IndexedDB Persistence (`docs/db.js`)**: Stores all plans, personal events, to-dos, settings, and muted preferences locally inside the device's `IndexedDB` (`moebius_local_pwa`), with one-tap **`.json` Backup Export / Restore** for offline device-to-device transfer.
   - **Client-Side Domain Engine (`docs/engine.js`)**: Executes identical block-grouping, free-window detection, trilingual (EN · DE · IT) rule-based chat, recurring weekly series, and RFC 5545 `.ics` export directly on the device.
2. **Local Python + MySQL Edition (`moebius/`, `run.py`, `schema.sql`)**:
   - Loopback-locked FastAPI + MySQL 8.0+ (`127.0.0.1`) server for local desktop database storage.

---

## 7. Monetisation Basis: möbius Standard vs. möbius Pro (Paddle Billing v2)

To keep core schedule parsing free while providing sustainable athlete/pro-level upgrades without hosting a payment backend, `möbius` separates **Standard** and **Pro** entitlements across both runtimes (`moebius/billing.py` & `docs/moebius/billing.js`):

| Capability | möbius Standard (Free) | möbius Pro |
| :--- | :--- | :--- |
| **PDF Weekly Schedule Parser** | Automatic EN · DE · IT 7-column parser | + **Custom Club PDF Template Profiles** (`keyword = category` overrides, custom default session length, and `auto_mute` keywords) |
| **Workload Analytics** | Single-week Club / Personal / Free load bar | + **6-Week Training-Load Trend Chart** (interactive stacked Club + Personal hours across 6 consecutive weeks) |
| **Calendar `.ics` Export** | Active 7-day week `.ics` download | + **Batch Multi-Week / Full-Schedule `.ics` Export** with Club/Personal category filters and native `VALARM` reminders (15 / 30 min) |

- **Merchant of Record (`Paddle.js` v2 Overlay Checkout)**: `docs/moebius/billing.js` lazy-loads `https://cdn.paddle.com/paddle/v2/paddle.js` only when the user initiates checkout, handles global VAT/sales tax via Paddle, unlocks Pro locally in `IndexedDB` on `checkout.completed` (preserved inside `.json` device backups), and supports restoring via a Paddle Transaction ID (`txn_...`).
- **Cryptographic Webhook Verifier (`moebius/billing.py`)**: Includes `verify_paddle_webhook_signature()` implementing Paddle Billing v2's `Paddle-Signature: ts=...;h1=...` HMAC-SHA256 verification with 300-second replay protection for optional server/edge receipt validation.


