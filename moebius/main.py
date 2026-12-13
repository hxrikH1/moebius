"""möbius FastAPI server — 100% Local Processing & Local Storage.

All HTTP endpoints, PDF parsing, rule-based chat, notifications, and database persistence
execute strictly on the local machine (`127.0.0.1` / `localhost` / `::1`) with zero external
network traffic.
"""

from __future__ import annotations

import asyncio
import hashlib
import ipaddress
import json
import logging
import os
import re
import secrets
from contextlib import asynccontextmanager
from datetime import date, timedelta
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, File, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator
from starlette.middleware.sessions import SessionMiddleware

from . import auth, billing, chat, config, db, ical, icons, paddle_fulfillment, pdf_parser, scheduler
from . import schedule as s

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("moebius")

STATIC_DIR = os.path.join(config.PACKAGE_DIR, "static")
HHMM_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
ALLOWED_LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", "testserver"}
ALLOWED_LOCAL_CLIENTS = {"127.0.0.1", "::1", "localhost", "testclient"}


def _is_loopback_addr(addr: Optional[str]) -> bool:
    if not addr:
        return True
    cleaned = addr.strip().lower()
    if cleaned in ALLOWED_LOCAL_CLIENTS or cleaned in ALLOWED_LOCAL_HOSTS:
        return True
    try:
        return ipaddress.ip_address(cleaned).is_loopback
    except ValueError:
        return False


def load_or_create_session_secret() -> str:
    path = os.path.abspath(config.SECRET_KEY_PATH)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if os.path.isfile(path):
        with open(path, "r", encoding="utf-8") as f:
            existing = f.read().strip()
        if existing:
            return existing
    secret = secrets.token_urlsafe(48)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(secret)
    return secret


def compute_asset_version() -> str:
    """Compute a short SHA-256 content hash across core static files for automatic cache busting."""
    hasher = hashlib.sha256()
    for fname in ("index.html", "style.css", "app.js", "sw.js", "manifest.webmanifest"):
        fpath = os.path.join(STATIC_DIR, fname)
        if os.path.isfile(fpath):
            with open(fpath, "rb") as f:
                hasher.update(f.read())
    return hasher.hexdigest()[:10]


@asynccontextmanager
async def lifespan(app: FastAPI):
    config.assert_local_host(config.DB_HOST, "MOEBIUS_DB_HOST")
    icons.ensure_icons(STATIC_DIR)
    db.init_db()
    app.state.asset_version = compute_asset_version()
    task = asyncio.create_task(scheduler.scheduler_loop()) if config.ENABLE_SCHEDULER else None
    try:
        yield
    finally:
        if task:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass
        db.close_pool()


app = FastAPI(
    title="möbius (Local)",
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)
app.add_middleware(
    SessionMiddleware,
    secret_key=load_or_create_session_secret(),
    session_cookie="moebius_session",
    max_age=400 * 86400,
    same_site="lax",
    https_only=config.is_cloud_deployment(),
)


def _is_allowed_cloud_host(hostname: str) -> bool:
    allowed = config.get_allowed_hosts()
    if "*" in allowed or hostname in allowed or hostname in ALLOWED_LOCAL_HOSTS:
        return True
    return hostname.endswith((".onrender.com", ".up.railway.app", ".fly.dev", ".trycloudflare.com", ".ngrok-free.app"))


@app.middleware("http")
async def local_security_gate(request: Request, call_next):
    hostname = (request.url.hostname or "").lower()
    client_host = request.client.host if request.client else "127.0.0.1"
    is_webhook = request.url.path == "/api/webhooks/paddle"

    if not is_webhook:
        if config.is_cloud_deployment():
            if not _is_allowed_cloud_host(hostname):
                return JSONResponse({"error": "Disallowed Host header."}, status_code=403)
        else:
            if not _is_loopback_addr(hostname) or not _is_loopback_addr(client_host):
                return JSONResponse(
                    {"error": "möbius is strictly local-only and accepts connections from localhost/127.0.0.1 only."},
                    status_code=403,
                )

    content_len = request.headers.get("content-length")
    max_body = config.MAX_PDF_BYTES + 100_000 if request.url.path == "/api/plan/parse" else 500_000
    if content_len and content_len.isdigit() and int(content_len) > max_body:
        return JSONResponse({"error": "File too large (maximum 10 MB)."}, status_code=413)

    if not is_webhook and request.method in ("POST", "PUT", "PATCH", "DELETE") and request.headers.get("x-moebius") != "1":
        return JSONResponse({"error": "Invalid request origin header."}, status_code=403)

    is_paddle_page = request.url.path.startswith(("/pricing", "/welcome", "/account", "/moebius", "/terms", "/privacy", "/refund"))
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin" if is_paddle_page else "no-referrer"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-Robots-Tag"] = "noindex, nofollow"
    if is_paddle_page:
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' https://cloud.umami.is https://cdn.paddle.com https://public.profitwell.com; "
            "frame-src https://buy.paddle.com https://sandbox-buy.paddle.com; "
            "worker-src 'self' blob:; "
            "style-src 'self' 'unsafe-inline' https://cdn.paddle.com; "
            "img-src 'self' data: blob: https://*.paddle.com; "
            "connect-src 'self' https://cloud.umami.is https://api-gateway.umami.dev https://*.umami.is https://*.umami.dev https://*.paddle.com; "
            "manifest-src 'self'; object-src 'none'; base-uri 'self'"
        )
    else:
        # Strict local-only CSP: zero external connections, scripts, fonts, or images allowed
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; "
            "img-src 'self' data:; connect-src 'self'; manifest-src 'self'; "
            "base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'"
        )
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    elif request.url.path in ("/sw.js", "/manifest.webmanifest"):
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    return response


def db_session():
    """Bind a single pooled local MySQL connection to the lifetime of the request."""
    with db.request_session() as con:
        yield con


def current_user(request: Request) -> int:
    if not config.REQUIRE_LOCAL_AUTH and not config.is_cloud_deployment():
        uid = request.session.get("uid")
        ver = request.session.get("ver")
        if uid:
            u = db.get_user_by_id(int(uid))
            if u and int(u.get("token_version", 1)) == int(ver or 0):
                return int(u["id"])
        return 1
    return require_authenticated_session(request)


def require_authenticated_session(request: Request) -> int:
    """Strictly require a verified signed-in session (used by Account & Customer Portal)."""
    uid = request.session.get("uid")
    ver = request.session.get("ver")
    if not uid:
        raise HTTPException(401, "Not signed in.")
    user = db.get_user_by_id(int(uid))
    if not user or int(user.get("token_version", 1)) != int(ver or 0):
        request.session.clear()
        raise HTTPException(401, "Session expired. Please sign in again.")
    return int(user["id"])


# =====================================================================
# Input Validation Schemas
# =====================================================================

def _valid_date(val: Any) -> str:
    try:
        dt = date.fromisoformat(val)
    except (TypeError, ValueError) as exc:
        raise ValueError("Invalid ISO date") from exc
    if not (2020 <= dt.year <= 2100) or dt.isoformat() != val:
        raise ValueError("Date out of range")
    return val


def _valid_time(val: Any) -> Optional[str]:
    if val in (None, ""):
        return None
    if not isinstance(val, str) or not HHMM_RE.match(val):
        raise ValueError("Time must be HH:MM")
    return val


def _clean_str(val: Optional[str], limit: int) -> str:
    return re.sub(r"\s+", " ", (val or "")).strip()[:limit]


class EventIn(BaseModel):
    date: str
    start: Optional[str] = None
    end: Optional[str] = None
    meet: Optional[str] = None
    title: str = Field(max_length=300)
    notes: str = Field("", max_length=1000)
    category: str = "personal"
    half_day: Optional[str] = None
    end_estimated: bool = False
    hidden: bool = False
    plan_start: Optional[str] = None
    time_modified: bool = False

    _vd = field_validator("date")(classmethod(lambda cls, v: _valid_date(v)))
    _vt = field_validator("start", "end", "meet", "plan_start")(classmethod(lambda cls, v: _valid_time(v)))

    @field_validator("title")
    @classmethod
    def _vtitle(cls, v: str) -> str:
        t = _clean_str(v, 120)
        if not t:
            raise ValueError("Title is required")
        return t

    @field_validator("category")
    @classmethod
    def _vcat(cls, v: str) -> str:
        if v not in s.CATEGORIES:
            raise ValueError("Unknown category")
        return v

    @field_validator("half_day")
    @classmethod
    def _vhalf(cls, v: Optional[str]) -> Optional[str]:
        return v if v in ("morning", "afternoon") else None


class EventPatch(BaseModel):
    date: Optional[str] = None
    start: Optional[str] = None
    end: Optional[str] = None
    title: Optional[str] = Field(None, max_length=300)
    notes: Optional[str] = Field(None, max_length=1000)
    hidden: Optional[bool] = None

    _vd = field_validator("date")(classmethod(lambda cls, v: None if v is None else _valid_date(v)))
    _vt = field_validator("start", "end")(classmethod(lambda cls, v: _valid_time(v)))


class PlanCommitIn(BaseModel):
    monday: str
    season: Optional[str] = Field(None, max_length=32)
    filename: str = Field("", max_length=200)
    events: List[EventIn] = Field(max_length=250)

    @field_validator("monday")
    @classmethod
    def _vmon(cls, v: str) -> str:
        _valid_date(v)
        if date.fromisoformat(v).weekday() != 0:
            raise ValueError("Monday date is not a Monday")
        return v


class TodoIn(BaseModel):
    text: str = Field(max_length=500)
    date: Optional[str] = None

    _vd = field_validator("date")(classmethod(lambda cls, v: None if v in (None, "") else _valid_date(v)))


class TodoPatch(BaseModel):
    text: Optional[str] = Field(None, max_length=500)
    date: Optional[str] = None
    done: Optional[bool] = None

    _vd = field_validator("date")(classmethod(lambda cls, v: None if v in (None, "") else _valid_date(v)))


class ChatIn(BaseModel):
    text: str = Field(max_length=400)


class SettingsIn(BaseModel):
    day_start: str
    day_end: str
    min_free_minutes: int = Field(ge=15, le=240)
    training_duration: int = Field(ge=30, le=240)
    notify_enabled: bool = True
    push_block: bool
    push_each: bool
    lead_club: int = Field(ge=5, le=240)
    lead_personal: int = Field(ge=5, le=240)
    evening_enabled: bool
    evening_time: str
    upload_enabled: bool
    upload_time: str
    theme: str = "light"
    language: str = "en"
    active_pdf_profile: str = Field("default", max_length=64)
    pdf_profiles: List[Dict[str, Any]] = Field(default_factory=list, max_length=20)

    @field_validator("day_start", "day_end", "evening_time", "upload_time")
    @classmethod
    def _vtimes(cls, v: str) -> str:
        res = _valid_time(v)
        if not res:
            raise ValueError("Time is required")
        return res

    @field_validator("theme")
    @classmethod
    def _vtheme(cls, v: str) -> str:
        return v if v in ("light", "dark", "auto") else "light"

    @field_validator("language")
    @classmethod
    def _vlang(cls, v: str) -> str:
        val = (v or "en").strip().lower()
        return val if val in ("en", "de", "it") else "en"


class LoginIn(BaseModel):
    username: str = Field(max_length=190)
    password: str = Field(max_length=300)


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=190)
    password: str = Field(min_length=8, max_length=300)
    display_name: str = Field("", max_length=120)


class PasswordChangeIn(BaseModel):
    current_password: str = Field(max_length=300)
    new_password: str = Field(min_length=8, max_length=300)


class BillingCompleteIn(BaseModel):
    tier: str = Field("pro", max_length=16)
    transaction_id: Optional[str] = Field(None, max_length=64)
    customer_email: Optional[str] = Field(None, max_length=190)


# =====================================================================
# Local Authentication Endpoints
# =====================================================================

@app.get("/api/me")
def get_me(request: Request, _con=Depends(db_session)):
    if not config.REQUIRE_LOCAL_AUTH:
        return {"authenticated": True, "local": True, "username": "local"}
    uid = request.session.get("uid")
    ver = request.session.get("ver")
    user = db.get_user_by_id(int(uid)) if uid else None
    valid = bool(user and int(user.get("token_version", 1)) == int(ver or 0))
    return {
        "authenticated": valid,
        "local": False,
        "username": user["username"] if valid and user else None,
    }


@app.post("/api/auth/login")
def login(payload: LoginIn, request: Request, _con=Depends(db_session)):
    uname = payload.username.strip().lower()
    client_ip = (request.client.host if request.client else "127.0.0.1")[:64]
    attempt_key = f"{client_ip}|{uname}"
    if db.count_login_attempts(attempt_key) >= 8:
        raise HTTPException(429, "Too many failed attempts. Please wait 10 minutes.")
    user = db.get_user_by_username(uname)
    if not user or not auth.verify_password(payload.password, user["pw_hash"]):
        db.record_login_attempt(attempt_key)
        raise HTTPException(401, "Invalid username or password.")
    request.session.clear()
    request.session["uid"] = user["id"]
    request.session["ver"] = int(user.get("token_version", 1))
    return {"authenticated": True, "username": user["username"]}


@app.post("/api/auth/register")
def register(payload: RegisterIn, request: Request, _con=Depends(db_session)):
    uname = payload.username.strip().lower()
    if not uname or len(uname) < 3:
        raise HTTPException(422, "Valid email or username is required.")
    if db.get_user_by_username(uname, require_password=False):
        raise HTTPException(409, "An account with this email already exists.")
    disp = _clean_str(payload.display_name, 120) or uname.split("@", 1)[0]
    uid = db.create_user(uname, disp, auth.hash_password(payload.password))
    # Auto-link if a Paddle customer with this email was already mirrored via webhook
    if "@" in uname:
        mirrored = db.get_customer_by_email(uname)
        if mirrored:
            db.link_user_to_paddle_customer(mirrored["customer_id"], email=uname, user_id=uid)
            db.reconcile_customer_access(mirrored["customer_id"], user_id=uid)
    request.session.clear()
    request.session["uid"] = uid
    request.session["ver"] = 1
    return {"authenticated": True, "username": uname, "user_id": uid}


@app.post("/api/auth/logout")
def logout(request: Request):
    request.session.clear()
    return {"authenticated": False}


@app.post("/api/auth/password")
def change_password(
    payload: PasswordChangeIn,
    request: Request,
    uid: int = Depends(current_user),
    _con=Depends(db_session),
):
    if not config.REQUIRE_LOCAL_AUTH:
        raise HTTPException(409, "Password login is disabled in single-user mode (set MOEBIUS_AUTH=1 to enable).")
    user = db.get_user_by_id(uid)
    if not user or not auth.verify_password(payload.current_password, user["pw_hash"]):
        raise HTTPException(401, "Current password is incorrect.")
    new_ver = db.update_user_password(uid, auth.hash_password(payload.new_password))
    request.session["ver"] = new_ver
    return {"ok": True, "token_version": new_ver}


# =====================================================================
# Unified Local Application State (Single Source of Truth)
# =====================================================================

@app.get("/api/state")
def get_state(request: Request, uid: int = Depends(current_user), _con=Depends(db_session)):
    now = scheduler.now_local()
    today = now.date()
    from_date = (today - timedelta(days=28)).isoformat()
    settings = db.get_settings(uid)
    events = db.list_events(uid, from_date)

    monday = today - timedelta(days=today.weekday())
    tracked_days = {ev["date"] for ev in events}
    tracked_days |= {(monday + timedelta(days=i)).isoformat() for i in range(-7, 35)}

    blocks_by_day: Dict[str, List[Dict[str, Any]]] = {}
    free_by_day: Dict[str, List[Dict[str, Any]]] = {}
    now_min = now.hour * 60 + now.minute

    for day_iso in sorted(tracked_days):
        blocks_by_day[day_iso] = s.build_cards(events, day_iso, settings["min_free_minutes"])
        after = now_min if day_iso == today.isoformat() else None
        free_by_day[day_iso] = (
            []
            if day_iso < today.isoformat()
            else s.free_windows(
                events,
                day_iso,
                day_start=settings["day_start"],
                day_end=settings["day_end"],
                min_free=settings["min_free_minutes"],
                after_min=after,
            )
        )

    tier = db.get_user_tier(uid)
    week_range = range(-2, 5) if tier == "pro" else range(-1, 5)
    week_stats: Dict[str, Dict[str, Any]] = {}
    for wk_offset in week_range:
        wk_mon = (monday + timedelta(days=7 * wk_offset)).isoformat()
        week_stats[wk_mon] = s.week_summary(
            events,
            wk_mon,
            day_start=settings["day_start"],
            day_end=settings["day_end"],
            min_free=settings["min_free_minutes"],
        )

    return {
        "now": now.strftime("%Y-%m-%dT%H:%M"),
        "tier": tier,
        "pro_features": sorted(billing.PRO_FEATURES),
        "events": events,
        "blocks": blocks_by_day,
        "free": free_by_day,
        "week_stats": week_stats,
        "todos": db.list_todos(uid),
        "plans": db.list_plans(uid),
        "settings": settings,
        "storage": {
            "mode": "local",
            "engine": config.DB_ENGINE,
            "host": config.DB_HOST if config.DB_ENGINE == "mysql" else "local-disk",
        },
        "version": getattr(request.app.state, "asset_version", "1"),
    }


# =====================================================================
# Weekly PDF Plan Ingestion (Processed 100% Locally in RAM)
# =====================================================================

def _title_mute_key(ev: Dict[str, Any]) -> str:
    if ev.get("category") == "u23":
        return "u23"
    return re.sub(r"\s+", " ", ev["title"].lower()).strip()


@app.post("/api/plan/parse")
async def parse_plan_upload(file: UploadFile = File(...), uid: int = Depends(current_user)):
    raw = await file.read(config.MAX_PDF_BYTES + 1)
    if len(raw) > config.MAX_PDF_BYTES:
        raise HTTPException(413, "File is too large (maximum 10 MB).")

    try:
        parsed = await asyncio.wait_for(asyncio.to_thread(pdf_parser.parse_plan_pdf, raw), timeout=60)
    except pdf_parser.PlanParseError as exc:
        raise HTTPException(422, str(exc)) from exc
    except asyncio.TimeoutError as exc:
        raise HTTPException(422, "PDF parsing timed out. Please verify this is a weekly plan PDF.") from exc

    def _enrich() -> Dict[str, Any]:
        with db.connection():
            settings = db.get_settings(uid)
            tier = db.get_user_tier(uid)
            active_prof = None
            if tier == "pro" and settings.get("active_pdf_profile") != "default":
                for pf in settings.get("pdf_profiles") or []:
                    if isinstance(pf, dict) and pf.get("id") == settings.get("active_pdf_profile"):
                        active_prof = pf
                        break
            if active_prof:
                billing.apply_pdf_profile(parsed["events"], active_prof)
            train_dur = int((active_prof or {}).get("training_duration") or settings["training_duration"])
            s.fill_end_times(parsed["events"], train_dur)
            muted = db.get_muted_titles(uid)
            for ev in parsed["events"]:
                ev["plan_start"] = ev["start"]
                ev["time_modified"] = False
                ev["hidden"] = bool(ev.get("hidden")) or (_title_mute_key(ev) in muted)
                ev["diff_badge"] = None

            existing_plan = db.get_plan_by_monday(uid, parsed["monday"])
            parsed["replaces_existing"] = bool(existing_plan)
            parsed["removed_events"] = []

            if existing_plan:
                sunday = (date.fromisoformat(parsed["monday"]) + timedelta(days=6)).isoformat()
                prev_events = [
                    e
                    for e in db.list_events(uid, parsed["monday"], sunday)
                    if e.get("plan_id") == existing_plan["id"]
                ]
                remaining = list(prev_events)
                for ev in parsed["events"]:
                    exact = [
                        old
                        for old in remaining
                        if old["date"] == ev["date"]
                        and old["title"] == ev["title"]
                        and old["plan_start"] == ev["plan_start"]
                    ]
                    similar = [
                        old
                        for old in remaining
                        if old["date"] == ev["date"] and old["title"] == ev["title"]
                    ]
                    if exact:
                        old = exact[0]
                        remaining.remove(old)
                        ev["hidden"] = old["hidden"]
                        if old["time_modified"]:
                            ev.update(
                                start=old["start"],
                                end=old["end"],
                                end_estimated=False,
                                time_modified=True,
                            )
                    elif similar:
                        old = similar[0]
                        remaining.remove(old)
                        ev["diff_badge"] = f"was {old['plan_start'] or 'unscheduled'}"
                        ev["hidden"] = old["hidden"]
                    else:
                        ev["diff_badge"] = "new"

                parsed["removed_events"] = [
                    {"date": old["date"], "start": old["start"], "title": old["title"]}
                    for old in remaining
                ]

            parsed["filename"] = _clean_str(os.path.basename(file.filename or "Plan.pdf"), 120)
            return parsed

    return await asyncio.to_thread(_enrich)


@app.post("/api/plan/commit")
def commit_plan(payload: PlanCommitIn, uid: int = Depends(current_user), _con=Depends(db_session)):
    mo = date.fromisoformat(payload.monday)
    sunday = (mo + timedelta(days=6)).isoformat()
    items = [e.model_dump() for e in payload.events]
    if not items:
        raise HTTPException(422, "No events provided in the plan.")
    if any(not (payload.monday <= e["date"] <= sunday) for e in items):
        raise HTTPException(422, "One or more events fall outside the selected week.")

    for ev in items:
        if not ev["start"]:
            ev["end"] = None
    settings = db.get_settings(uid)
    s.fill_end_times(items, settings["training_duration"])

    enabled_keys = {_title_mute_key(e) for e in items if not e["hidden"]}
    muted_keys = {_title_mute_key(e) for e in items if e["hidden"]} - enabled_keys
    db.update_muted_titles(uid, enabled_keys, muted_keys)

    db.replace_plan(
        uid,
        {
            "monday": payload.monday,
            "iso_week": mo.isocalendar()[1],
            "iso_year": mo.isocalendar()[0],
            "season": payload.season,
            "filename": _clean_str(payload.filename, 120),
            "uploaded_at": scheduler.now_local().strftime("%Y-%m-%dT%H:%M"),
        },
        items,
    )
    visible_count = sum(1 for e in items if not e["hidden"])
    return {"saved": visible_count}


@app.delete("/api/plan/{plan_id}")
def remove_plan(plan_id: str, uid: int = Depends(current_user)):
    if not db.delete_plan(uid, plan_id):
        raise HTTPException(404, "Plan not found.")
    return {"ok": True}


# =====================================================================
# Events CRUD
# =====================================================================

def _validate_time_order(start: Optional[str], end: Optional[str]) -> None:
    if start and end and s.to_minutes(end) <= s.to_minutes(start):
        raise HTTPException(422, "End time must be after start time.")


@app.post("/api/events")
def create_personal_event(payload: EventIn, uid: int = Depends(current_user)):
    data = payload.model_dump()
    data.update(
        source="personal",
        category="personal",
        hidden=False,
        plan_start=None,
        time_modified=False,
        meet=None,
        half_day=None,
    )
    if not data["start"]:
        raise HTTPException(422, "Please provide a start time.")
    if not data["end"]:
        data["end"] = s.to_hhmm(s.to_minutes(data["start"]) + 60)
    _validate_time_order(data["start"], data["end"])
    eid = db.create_event(uid, data)
    return db.get_event(uid, eid)


@app.patch("/api/events/{event_id}")
def modify_event(event_id: str, payload: EventPatch, uid: int = Depends(current_user)):
    existing = db.get_event(uid, event_id)
    if not existing:
        raise HTTPException(404, "Event not found.")
    changes = payload.model_dump(exclude_unset=True)

    if "title" in changes:
        changes["title"] = _clean_str(changes["title"], 120)
        if not changes["title"]:
            raise HTTPException(422, "Title cannot be empty.")
    if "notes" in changes:
        changes["notes"] = _clean_str(changes["notes"], 500)
    if changes.get("date", 1) is None:
        changes.pop("date", None)

    if "start" in changes or "end" in changes:
        start = changes.get("start", existing["start"])
        end = changes.get("end", existing["end"])
        if start and not end:
            end = s.to_hhmm(
                s.to_minutes(start)
                + s.default_duration(existing["category"], existing["title"])
            )
        if not start:
            end = None
            if existing["source"] == "personal":
                raise HTTPException(422, "Personal entries require a start time.")
        _validate_time_order(start, end)
        if (start, end) != (existing["start"], existing["end"]):
            changes.update(start=start, end=end, end_estimated=False, time_modified=True)
            if existing["meet"] and start != existing["start"]:
                changes["meet"] = None

    db.update_event(uid, event_id, changes)
    return db.get_event(uid, event_id)


@app.delete("/api/events/series/{series_id}")
def remove_event_series(series_id: str, uid: int = Depends(current_user)):
    count = db.delete_series(uid, series_id)
    if not count:
        raise HTTPException(404, "Series not found.")
    return {"deleted": count}


@app.delete("/api/events/{event_id}")
def remove_event(event_id: str, uid: int = Depends(current_user)):
    existing = db.get_event(uid, event_id)
    if not existing:
        raise HTTPException(404, "Event not found.")
    if existing["source"] != "personal":
        raise HTTPException(409, "Club plan events can be hidden rather than deleted.")
    db.delete_event(uid, event_id)
    return {"ok": True}


# =====================================================================
# To-dos CRUD
# =====================================================================

@app.post("/api/todos")
def add_todo(payload: TodoIn, uid: int = Depends(current_user)):
    txt = _clean_str(payload.text, 300)
    if not txt:
        raise HTTPException(422, "To-do text is required.")
    return {"id": db.create_todo(uid, txt, payload.date)}


@app.patch("/api/todos/{todo_id}")
def edit_todo(todo_id: str, payload: TodoPatch, uid: int = Depends(current_user)):
    changes = payload.model_dump(exclude_unset=True)
    if "text" in changes:
        changes["text"] = _clean_str(changes["text"], 300)
        if not changes["text"]:
            raise HTTPException(422, "To-do text cannot be empty.")
    if "done" in changes:
        changes["done_at"] = (
            scheduler.now_local().strftime("%Y-%m-%dT%H:%M") if changes["done"] else None
        )
    if not db.update_todo(uid, todo_id, changes):
        raise HTTPException(404, "To-do not found.")
    return {"ok": True}


@app.delete("/api/todos/{todo_id}")
def remove_todo(todo_id: str, uid: int = Depends(current_user)):
    if not db.delete_todo(uid, todo_id):
        raise HTTPException(404, "To-do not found.")
    return {"ok": True}


# =====================================================================
# Rule-Based Bilingual Chat (100% Local)
# =====================================================================

@app.post("/api/chat")
def chat_endpoint(payload: ChatIn, uid: int = Depends(current_user), _con=Depends(db_session)):
    now = scheduler.now_local()
    today = now.date()
    events = db.list_events(uid, today.isoformat())
    settings = db.get_settings(uid)

    reply = chat.interpret(
        payload.text,
        events,
        today,
        now.hour * 60 + now.minute,
        settings,
    )
    act = reply.pop("action", None)

    if act and act["type"] == "event":
        lang = settings.get("language", "en")
        ev = act["event"]
        eid = db.create_event(uid, dict(ev, category="personal", source="personal"))
        saved = db.get_event(uid, eid)
        if saved:
            reply["events"] = [chat._describe_event(saved, lang=lang)]
        reply["text"] = chat._tr(
            lang,
            "scheduled_for",
            day=chat.relative_day_label(date.fromisoformat(ev["date"]), today, lang=lang),
        )
        reply["undo"] = {"kind": "event", "id": eid}

    elif act and act["type"] == "series":
        lang = settings.get("language", "en")
        series_id = db.new_id()
        to_insert = [
            dict(ev, category="personal", source="personal", series_id=series_id)
            for ev in act["events"]
        ]
        created_ids = db.create_events_bulk(uid, to_insert)
        created_events = [db.get_event(uid, cid) for cid in created_ids]
        reply["events"] = [chat._describe_event(e, lang=lang) for e in created_events if e]
        reply["undo"] = {"kind": "series", "id": series_id}

    elif act and act["type"] == "todo":
        tid = db.create_todo(uid, act["text"], act["date"])
        reply["todo"] = act["text"]
        reply["undo"] = {"kind": "todo", "id": tid}

    return reply


# =====================================================================
# Settings, Local Notifications & Local iCal (.ics) Export
# =====================================================================

@app.put("/api/settings")
def update_settings(payload: SettingsIn, uid: int = Depends(current_user)):
    data = payload.model_dump()
    if s.to_minutes(data["day_end"]) - s.to_minutes(data["day_start"]) < 120:
        raise HTTPException(422, "Active day window must span at least 2 hours.")
    return db.save_settings(uid, data)


@app.get("/api/notifications/pending")
def pending_notifications(uid: int = Depends(current_user), _con=Depends(db_session)):
    return {"notifications": db.pop_pending_notifications(uid)}


@app.post("/api/notifications/test")
def trigger_test_notification(uid: int = Depends(current_user), _con=Depends(db_session)):
    nid = db.enqueue_local_notification(
        uid,
        "In 30 min: Team Check-in",
        "09:30 · next 10:00 Video Briefing · 11:00 Pitch Training",
        tag="local-test",
    )
    return {"queued": nid}


@app.get("/api/calendar.ics")
def download_ics(
    scope: str = "week",
    category_filter: str = "all",
    alarm: int = 0,
    uid: int = Depends(current_user),
):
    now = scheduler.now_local()
    today = now.date()
    monday = today - timedelta(days=today.weekday())
    tier = db.get_user_tier(uid)

    if tier != "pro" and (scope != "week" or category_filter != "all" or alarm > 0):
        raise HTTPException(403, "Batch, filtered, and VALARM calendar exports require möbius Pro.")

    if scope == "all":
        events = db.list_events(uid)
    elif scope == "4weeks":
        events = db.list_events(uid, monday.isoformat(), (monday + timedelta(days=27)).isoformat())
    else:
        events = db.list_events(uid, monday.isoformat(), (monday + timedelta(days=6)).isoformat())

    if category_filter == "club":
        events = [e for e in events if e.get("source") != "personal" and e.get("category") != "personal"]
    elif category_filter == "personal":
        events = [e for e in events if e.get("source") == "personal" or e.get("category") == "personal"]

    alarm_min = max(5, min(120, int(alarm))) if (tier == "pro" and alarm > 0) else None
    ics_body = ical.export_ics(
        events,
        calendar_name="möbius Schedule",
        tzid=config.TIMEZONE,
        alarm_minutes=alarm_min,
    )
    return Response(
        content=ics_body,
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="moebius-schedule.ics"'},
    )


# =====================================================================
# Static PWA Shell with Automatic Asset Hash Injection
# =====================================================================

@app.api_route("/", methods=["GET", "HEAD"])
def index_page(request: Request):
    ver = getattr(request.app.state, "asset_version", "1")
    with open(os.path.join(STATIC_DIR, "index.html"), "r", encoding="utf-8") as f:
        html = f.read().replace("__ASSET_VERSION__", ver)
    return HTMLResponse(html, headers={"Cache-Control": "no-cache"})


@app.api_route("/sw.js", methods=["GET", "HEAD"])
def service_worker(request: Request):
    ver = getattr(request.app.state, "asset_version", "1")
    with open(os.path.join(STATIC_DIR, "sw.js"), "r", encoding="utf-8") as f:
        js = f.read().replace("__ASSET_VERSION__", ver)
    return Response(
        content=js,
        media_type="application/javascript; charset=utf-8",
        headers={"Cache-Control": "no-cache, no-store, must-revalidate"},
    )


@app.api_route("/manifest.webmanifest", methods=["GET", "HEAD"])
def web_manifest():
    return FileResponse(
        os.path.join(STATIC_DIR, "manifest.webmanifest"),
        media_type="application/manifest+json",
        headers={"Cache-Control": "no-cache"},
    )


@app.api_route("/apple-touch-icon.png", methods=["GET", "HEAD"])
def apple_icon():
    return FileResponse(
        os.path.join(STATIC_DIR, "icon-180.png"),
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=86400"},
    )


@app.api_route("/favicon.ico", methods=["GET", "HEAD"])
def favicon():
    return FileResponse(
        os.path.join(STATIC_DIR, "icon-192.png"),
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=86400"},
    )


@app.get("/api/health")
def health(_con=Depends(db_session)):
    ok = db.health_check()
    return {
        "status": "ok" if ok else "degraded",
        "mode": "local-only",
        "engine": config.DB_ENGINE,
        "db_host": config.DB_HOST if config.DB_ENGINE == "mysql" else "local-disk",
    }


# =====================================================================
# Paddle Billing Pricing, Server Country Detection & Welcome Endpoints
# =====================================================================

DOCS_MOEBIUS_DIR = os.path.join(config.ROOT_DIR, "docs", "moebius")


def _resolve_signed_in_user(request: Request) -> Optional[Dict[str, Any]]:
    uid = request.session.get("uid")
    ver = request.session.get("ver")
    if uid:
        user = db.get_user_by_id(int(uid))
        if user and int(user.get("token_version", 1)) == int(ver or 0):
            return user
    elif not config.REQUIRE_LOCAL_AUTH and not config.is_cloud_deployment():
        return db.get_user_by_id(1)
    return None


def _resolve_signed_in_email(request: Request) -> Optional[str]:
    user = _resolve_signed_in_user(request)
    if user:
        candidate = str(user.get("email") or user.get("username") or "").strip()
        if "@" in candidate and "." in candidate.split("@", 1)[-1]:
            return candidate
    return None


def _resolve_signed_in_paddle_customer_id(request: Request, signed_user: Optional[Dict[str, Any]]) -> Optional[str]:
    """Return the authenticated user's `ctm_...` Paddle Customer ID for Paddle Retain (`pwCustomer`)."""
    if not signed_user or not request.session.get("uid"):
        return None
    cid = str(signed_user.get("paddle_customer_id") or "").strip()
    if not cid:
        uname = str(signed_user.get("username") or "").strip().lower()
        if "@" in uname:
            matched = db.get_customer_by_email(uname)
            if matched:
                cid = str(matched.get("customer_id") or "").strip()
    return cid if cid.startswith("ctm_") else None


def _build_paddle_runtime_payload(request: Request) -> Dict[str, Any]:
    try:
        paddle_cfg = config.get_paddle_client_config()
    except RuntimeError as exc:
        raise HTTPException(500, str(exc)) from exc
    signed_user = _resolve_signed_in_user(request)
    return {
        "environment": paddle_cfg["environment"],
        "clientToken": paddle_cfg["clientToken"],
        "countryCode": billing.detect_country_from_headers(request.headers),
        "customerEmail": _resolve_signed_in_email(request),
        "paddleCustomerId": _resolve_signed_in_paddle_customer_id(request, signed_user),
        "userId": int(signed_user["id"]) if signed_user and request.session.get("uid") else None,
        "serverMode": True,
    }


@app.get("/api/billing/config")
def get_billing_config(request: Request, _con=Depends(db_session)):
    return _build_paddle_runtime_payload(request)


@app.get("/paddle-env.js")
@app.get("/moebius/paddle-env.js")
def dynamic_paddle_env_js(request: Request, _con=Depends(db_session)):
    payload = _build_paddle_runtime_payload(request)
    assert "pdl_" not in json.dumps(payload), "Server API key must never enter client response."
    body = f"window.__MOEBIUS_PADDLE_ENV__ = {json.dumps(payload)};\n"
    return Response(
        content=body,
        media_type="application/javascript; charset=utf-8",
        headers={"Cache-Control": "no-store"},
    )


@app.post("/api/billing/complete")
def complete_billing_checkout(
    payload: BillingCompleteIn,
    uid: int = Depends(current_user),
    _con=Depends(db_session),
):
    tier = billing.normalize_tier(payload.tier)
    db.set_user_tier(uid, tier, paddle_transaction_id=payload.transaction_id)
    return {"ok": True, "tier": tier}


@app.api_route("/pricing", methods=["GET", "HEAD"])
@app.api_route("/pricing/", methods=["GET", "HEAD"])
def pricing_page(request: Request, _con=Depends(db_session)):
    # Fail loudly on the server if PADDLE_ENV or PADDLE_CLIENT_TOKEN is unset or mismatched
    _build_paddle_runtime_payload(request)
    path = os.path.join(DOCS_MOEBIUS_DIR, "pricing", "index.html")
    with open(path, "r", encoding="utf-8") as f:
        html = (
            f.read()
            .replace('href="../"', 'href="/"')
            .replace('href="../', 'href="/moebius/')
            .replace('src="../', 'src="/moebius/')
            .replace('src="./pricing.js"', 'src="/moebius/pricing/pricing.js"')
        )
    return HTMLResponse(html, headers={"Cache-Control": "no-store"})


@app.api_route("/welcome", methods=["GET", "HEAD"])
@app.api_route("/welcome/", methods=["GET", "HEAD"])
def welcome_page():
    path = os.path.join(DOCS_MOEBIUS_DIR, "welcome", "index.html")
    with open(path, "r", encoding="utf-8") as f:
        html = (
            f.read()
            .replace('href="../"', 'href="/"')
            .replace('href="../', 'href="/moebius/')
            .replace('src="../', 'src="/moebius/')
            .replace('src="./welcome.js"', 'src="/moebius/welcome/welcome.js"')
        )
    return HTMLResponse(html, headers={"Cache-Control": "no-store"})


# =====================================================================
# Paddle Webhook Fulfillment & Authenticated Self-Service Customer Portal
# =====================================================================

def _resolve_webhook_source_ip(request: Request) -> str:
    """Extract the connecting source IP behind Fly.io / Cloudflare edge proxies or direct socket."""
    for hdr in ("fly-client-ip", "cf-connecting-ip"):
        val = (request.headers.get(hdr) or "").strip()
        if val:
            return val
    xff = (request.headers.get("x-forwarded-for") or "").strip()
    if xff:
        return xff.split(",")[0].strip()
    return (request.client.host if request.client else "").strip()


@app.post("/api/webhooks/paddle")
async def paddle_webhook(request: Request):
    """Receive Paddle webhooks, enforce Paddle `/ips` allowlist + RAW `Paddle-Signature`, and mirror state."""
    enforce_ips = config.is_cloud_deployment() or os.environ.get("MOEBIUS_ENFORCE_WEBHOOK_IPS") == "1"
    if enforce_ips:
        source_ip = _resolve_webhook_source_ip(request)
        allowed = await asyncio.to_thread(paddle_fulfillment.is_allowed_paddle_webhook_ip, source_ip)
        if not allowed:
            log.warning("Rejected Paddle webhook from non-allowlisted IP: %s", source_ip)
            return JSONResponse({"error": "Forbidden webhook source IP."}, status_code=403)

    raw_body = await request.body()
    headers = dict(request.headers)

    try:
        envelope = paddle_fulfillment.verify_and_unmarshal_webhook(raw_body=raw_body, headers=headers)
    except paddle_fulfillment.WebhookConfigError as exc:
        log.error("Paddle webhook configuration error: %s", exc)
        return JSONResponse({"error": str(exc)}, status_code=500)
    except paddle_fulfillment.WebhookVerificationError as exc:
        log.warning("Rejected invalid Paddle webhook signature: %s", exc)
        return JSONResponse({"error": "Invalid webhook signature."}, status_code=400)

    def _run_fulfillment() -> Dict[str, Any]:
        with db.request_session():
            return paddle_fulfillment.dispatch_verified_webhook(envelope)

    result = await asyncio.to_thread(_run_fulfillment)
    return JSONResponse(result, status_code=200)


@app.get("/api/account/billing")
def account_billing_status(
    uid: int = Depends(require_authenticated_session),
    _con=Depends(db_session),
):
    user = db.get_user_by_id(uid)
    if not user:
        raise HTTPException(401, "Account not found.")
    cid = (user.get("paddle_customer_id") or "").strip()
    if not cid and "@" in (user.get("username") or ""):
        matched = db.get_customer_by_email(user["username"])
        if matched:
            cid = matched["customer_id"]
            db.link_user_to_paddle_customer(cid, email=user["username"], user_id=uid)
            db.reconcile_customer_access(cid, user_id=uid)

    subs = []
    if cid:
        for sub in db.list_subscriptions_for_customer(cid):
            subs.append(
                {
                    **sub,
                    "grants_pro_access": billing.subscription_grants_pro_access(sub),
                }
            )

    return {
        "username": user["username"],
        "tier": db.get_user_tier(uid),
        "has_paddle_customer": bool(cid),
        "subscriptions": subs,
    }


@app.post("/api/billing/portal")
def create_customer_portal_session(
    uid: int = Depends(require_authenticated_session),
    _con=Depends(db_session),
):
    """Mint a single-use Paddle Customer Portal URL for the authenticated user (server-resolved ID only)."""
    try:
        portal = paddle_fulfillment.mint_customer_portal_session_for_user(uid)
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(500, str(exc)) from exc
    except Exception as exc:
        log.error("Paddle Customer Portal session creation failed: %s", exc)
        raise HTTPException(502, "Could not create Paddle Customer Portal session.") from exc
    return {"url": portal["url"]}


@app.get("/account/portal")
def redirect_to_customer_portal(
    uid: int = Depends(require_authenticated_session),
    _con=Depends(db_session),
):
    """Authenticated server-side redirect directly to the Paddle-hosted Customer Portal."""
    try:
        portal = paddle_fulfillment.mint_customer_portal_session_for_user(uid)
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(500, str(exc)) from exc
    except Exception as exc:
        log.error("Paddle Customer Portal redirect failed: %s", exc)
        raise HTTPException(502, "Could not create Paddle Customer Portal session.") from exc
    return RedirectResponse(portal["url"], status_code=303)


@app.api_route("/account", methods=["GET", "HEAD"])
@app.api_route("/account/", methods=["GET", "HEAD"])
def account_page():
    path = os.path.join(DOCS_MOEBIUS_DIR, "account", "index.html")
    with open(path, "r", encoding="utf-8") as f:
        html = (
            f.read()
            .replace('href="../', 'href="/moebius/')
            .replace('src="./account.js"', 'src="/moebius/account/account.js"')
        )
    return HTMLResponse(html, headers={"Cache-Control": "no-store"})


def _serve_legal_doc(slug: str) -> HTMLResponse:
    path = os.path.join(config.ROOT_DIR, "docs", slug, "index.html")
    if not os.path.isfile(path):
        raise HTTPException(404, "Page not found.")
    with open(path, "r", encoding="utf-8") as f:
        return HTMLResponse(f.read(), headers={"Cache-Control": "public, max-age=300"})


@app.api_route("/terms", methods=["GET", "HEAD"])
@app.api_route("/terms/", methods=["GET", "HEAD"])
def terms_page():
    return _serve_legal_doc("terms")


@app.api_route("/privacy", methods=["GET", "HEAD"])
@app.api_route("/privacy/", methods=["GET", "HEAD"])
def privacy_page():
    return _serve_legal_doc("privacy")


@app.api_route("/refund", methods=["GET", "HEAD"])
@app.api_route("/refund/", methods=["GET", "HEAD"])
def refund_page():
    return _serve_legal_doc("refund")


@app.api_route("/logo.svg", methods=["GET", "HEAD"])
def root_logo_svg():
    logo_path = os.path.join(config.ROOT_DIR, "docs", "logo.svg")
    if os.path.isfile(logo_path):
        return FileResponse(logo_path, media_type="image/svg+xml")
    raise HTTPException(404, "Not found.")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
if os.path.isdir(DOCS_MOEBIUS_DIR):
    app.mount("/moebius", StaticFiles(directory=DOCS_MOEBIUS_DIR, html=True), name="moebius_docs")


@app.exception_handler(HTTPException)
async def http_error_handler(request: Request, exc: HTTPException):
    return JSONResponse({"error": exc.detail}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    log.info("Invalid request to %s: %s", request.url.path, [e.get("msg") for e in exc.errors()[:3]])
    return JSONResponse({"error": "Incomplete or invalid input fields."}, status_code=422)
