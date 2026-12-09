"""Sign-in with Google and GitHub, for the website and the mobile app.

- Website: real OAuth 2.0 redirect. The browser visits Google/GitHub and comes back with a one-time
  code; POST /api/auth/{google,github}/code trades it for tokens with the client secret, server side.
- Mobile app: the phone proves who the person is (Google ID token / GitHub device-flow token).

Either way we check the proof, find or create the account, and hand back a Phoenix session token.
The client then sends `Authorization: Bearer <token>` instead of X-Client-Id, and history follows the account.
"""

from __future__ import annotations

import hmac
import re
from datetime import datetime, timedelta, timezone
from typing import Literal
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, Header, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.auth import store
from app.auth.providers import (
    CodeRejected,
    InvalidCredential,
    Profile,
    ProviderUnavailable,
    github_device_poll,
    github_device_start,
    github_exchange_code,
    google_exchange_code,
)
from app.deps import bearer_token, current_user, get_db, parse_client_id
from app.errors import ApiError
from app.models import PlanEvent, User

router = APIRouter(prefix="/api/auth", tags=["auth"])


class GoogleLogin(BaseModel):
    id_token: str = Field(min_length=20, max_length=8192)


class GithubLogin(BaseModel):
    access_token: str = Field(min_length=10, max_length=512)


class GithubPoll(BaseModel):
    device_code: str = Field(min_length=10, max_length=200)


class CodeLogin(BaseModel):
    code: str = Field(min_length=3, max_length=2048)
    redirect_uri: str = Field(min_length=8, max_length=2048)
    code_verifier: str | None = Field(None, min_length=43, max_length=128)  # PKCE (RFC 7636)


def _iso(dt: datetime) -> str:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def is_admin(settings, u: User) -> bool:
    """Admin only while the account's verified email is still on the server's ADMIN_EMAILS list."""
    return bool(u.is_admin and u.email and u.email.lower() in settings.admin_email_list)


async def user_json(db: AsyncSession, u: User, settings=None) -> dict:
    return {
        "is_admin": bool(settings and is_admin(settings, u)),
        "id": str(u.uid),
        "name": u.name,
        "email": u.email,
        "avatar_url": u.avatar_url,
        "plan": u.plan or "free",
        "plan_until": _iso(u.plan_until) if u.plan_until else None,
        "profile": {"mode": u.mode, "age": u.age, "purpose": u.purpose,
                    "done": u.mode is not None and u.age is not None and u.purpose is not None},
        "providers": await store.providers_of(db, u),
    }


@router.get("/providers")
async def providers(request: Request):
    """Which sign-in buttons to show, with the public client IDs they need.

    `redirect` is true when the website's redirect sign-in is fully set up for that provider (the server
    also has its client secret). `redirect_uris` lists the website addresses registered as return
    addresses; a page opened anywhere else cannot finish a redirect sign-in.
    """
    s = request.app.state.settings
    google = s.google_client_id_list
    return {
        "google": {"client_id": google[0], "redirect": bool(s.google_client_secret)} if google else None,
        "github": {"client_id": s.github_client_id, "redirect": bool(s.github_client_secret)}
        if s.github_client_id else None,
        "redirect_uris": s.auth_redirect_uri_list,
        "chat_login": s.chat_login_required,
    }


def _check_redirect_uri(request: Request, uri: str) -> str:
    allowed = request.app.state.settings.auth_redirect_uri_list
    if allowed:
        if uri not in allowed:
            raise ApiError(400, "redirect_not_allowed", "This address is not registered for sign-in")
        return uri
    parts = urlsplit(uri)
    local = parts.hostname in ("localhost", "127.0.0.1")
    if parts.scheme != "https" and not (parts.scheme == "http" and local) or parts.fragment:
        raise ApiError(400, "redirect_not_allowed", "Sign-in return address must be https")
    return uri


async def _finish(request: Request, db: AsyncSession, profile: Profile, device: str | None) -> dict:
    user = await store.upsert_user(db, profile)
    moved = await store.adopt_device_history(db, user, parse_client_id(device))
    token, expires = await store.create_session(db, user, request.app.state.settings.session_days)
    body = {"token": token, "expires_at": _iso(expires), "user": await user_json(db, user, request.app.state.settings),
            "adopted_history": moved}
    await db.commit()
    return body


@router.post("/google")
async def login_google(body: GoogleLogin, request: Request, x_client_id: str | None = Header(None),
                       db: AsyncSession = Depends(get_db)):
    audiences = request.app.state.settings.google_client_id_list
    if not audiences:
        raise ApiError(503, "auth_unavailable", "Google sign-in is not set up on this server (GOOGLE_CLIENT_IDS)")
    try:
        profile = await run_in_threadpool(request.app.state.verify_google, body.id_token, audiences)
    except InvalidCredential as e:
        raise ApiError(401, "invalid_token", f"Google sign-in could not be verified: {e}") from e
    except ProviderUnavailable as e:
        raise ApiError(502, "provider_unavailable", "Could not reach Google to verify the sign-in") from e
    return await _finish(request, db, profile, x_client_id)


@router.post("/github")
async def login_github(body: GithubLogin, request: Request, x_client_id: str | None = Header(None),
                       db: AsyncSession = Depends(get_db)):
    s = request.app.state.settings
    if not s.github_client_id:
        raise ApiError(503, "auth_unavailable", "GitHub sign-in is not set up on this server (GITHUB_CLIENT_ID)")
    try:
        profile = await request.app.state.verify_github(body.access_token, s.github_client_id,
                                                        s.github_client_secret)
    except InvalidCredential as e:
        raise ApiError(401, "invalid_token", f"GitHub sign-in could not be verified: {e}") from e
    except ProviderUnavailable as e:
        raise ApiError(502, "provider_unavailable", "Could not reach GitHub to verify the sign-in") from e
    return await _finish(request, db, profile, x_client_id)


@router.post("/google/code")
async def login_google_code(body: CodeLogin, request: Request, x_client_id: str | None = Header(None),
                            db: AsyncSession = Depends(get_db)):
    """Website redirect sign-in, last step: trade Google's one-time code for a Phoenix session."""
    s = request.app.state.settings
    ids = s.google_client_id_list
    if not ids or not s.google_client_secret:
        raise ApiError(503, "auth_unavailable",
                       "Google sign-in is not set up on this server (GOOGLE_CLIENT_IDS + GOOGLE_CLIENT_SECRET)")
    redirect_uri = _check_redirect_uri(request, body.redirect_uri)
    try:
        id_token = await google_exchange_code(body.code, ids[0], s.google_client_secret, redirect_uri,
                                              body.code_verifier, request.app.state.oauth_http())
        profile = await run_in_threadpool(request.app.state.verify_google, id_token, [ids[0]])
    except CodeRejected as e:
        raise ApiError(401, "invalid_code", f"Google did not accept the sign-in code: {e}") from e
    except InvalidCredential as e:
        raise ApiError(401, "invalid_token", f"Google sign-in could not be verified: {e}") from e
    except ProviderUnavailable as e:
        raise ApiError(502, "provider_unavailable", "Could not finish the sign-in with Google") from e
    return await _finish(request, db, profile, x_client_id)


@router.post("/github/code")
async def login_github_code(body: CodeLogin, request: Request, x_client_id: str | None = Header(None),
                            db: AsyncSession = Depends(get_db)):
    """Website redirect sign-in, last step: trade GitHub's one-time code for a Phoenix session."""
    s = request.app.state.settings
    if not s.github_client_id or not s.github_client_secret:
        raise ApiError(503, "auth_unavailable",
                       "GitHub sign-in is not set up on this server (GITHUB_CLIENT_ID + GITHUB_CLIENT_SECRET)")
    redirect_uri = _check_redirect_uri(request, body.redirect_uri)
    try:
        token = await github_exchange_code(body.code, s.github_client_id, s.github_client_secret, redirect_uri,
                                           body.code_verifier, request.app.state.oauth_http())
        profile = await request.app.state.verify_github(token, s.github_client_id, s.github_client_secret)
    except CodeRejected as e:
        raise ApiError(401, "invalid_code", f"GitHub did not accept the sign-in code: {e}") from e
    except InvalidCredential as e:
        raise ApiError(401, "invalid_token", f"GitHub sign-in could not be verified: {e}") from e
    except ProviderUnavailable as e:
        raise ApiError(502, "provider_unavailable", "Could not finish the sign-in with GitHub") from e
    return await _finish(request, db, profile, x_client_id)


def _github_client_id(request: Request) -> str:
    cid = request.app.state.settings.github_client_id
    if not cid:
        raise ApiError(503, "auth_unavailable", "GitHub sign-in is not set up on this server (GITHUB_CLIENT_ID)")
    return cid


@router.post("/github/device")
async def github_device(request: Request):
    """Browser version of GitHub's device flow, step 1: get a code for the person to enter on github.com."""
    cid = _github_client_id(request)
    try:
        d = await github_device_start(cid, request.app.state.github_http())
    except ProviderUnavailable as e:
        raise ApiError(502, "provider_unavailable", f"Could not get a code from GitHub: {e}") from e
    return {k: d.get(k) for k in ("device_code", "user_code", "verification_uri", "interval", "expires_in")}


@router.post("/github/poll")
async def github_poll(body: GithubPoll, request: Request, x_client_id: str | None = Header(None),
                      db: AsyncSession = Depends(get_db)):
    """Step 2, call every `interval` seconds: 202 while waiting, the normal login response once approved."""
    cid = _github_client_id(request)
    try:
        r = await github_device_poll(cid, body.device_code, request.app.state.github_http())
    except ProviderUnavailable as e:
        raise ApiError(502, "provider_unavailable", "Could not reach GitHub") from e
    if r.get("access_token"):
        return await login_github(GithubLogin(access_token=r["access_token"]), request, x_client_id, db)
    err = r.get("error")
    if err in ("authorization_pending", "slow_down"):
        return JSONResponse({"status": "pending", "interval": r.get("interval")}, status_code=202)
    if err == "expired_token":
        raise ApiError(410, "code_expired", "The code expired; start again")
    if err == "access_denied":
        raise ApiError(403, "access_denied", "Sign-in was declined on GitHub")
    raise ApiError(400, "invalid_request", r.get("error_description") or str(err))


@router.get("/me")
async def me(request: Request, user: User | None = Depends(current_user), db: AsyncSession = Depends(get_db)):
    if user is None:
        raise ApiError(401, "not_signed_in", "Send Authorization: Bearer <token>")
    return {"user": await user_json(db, user, request.app.state.settings)}


@router.post("/logout", status_code=204)
async def logout(token: str | None = Depends(bearer_token), db: AsyncSession = Depends(get_db)):
    if token:
        await store.delete_session(db, token)
        await db.commit()
    return Response(status_code=204)


# Server-side voucher table: normalized_code -> plan granted
_SERVER_VOUCHERS: dict[str, str] = {}  # permanent vouchers: none any more, every plan is monthly

# Timed vouchers: normalized_code -> (plan, days). The plan ends by itself after `days`, checked on the server.
# Each timed voucher works once per account. Partner: Mizan (free Pro for 10 days).
# Every plan lasts a month (30 days) and then goes back to Free by itself.
_TIMED_VOUCHERS: dict[str, tuple[str, int]] = {
    "TBAACADEMY": ("pro", 30),
    "DILBEK": ("ultra", 30),
    "MIZAN": ("pro", 10),
}

# Plans from lowest to highest. A voucher never moves an account down (a Pro voucher on Ultra keeps Ultra).
PLAN_RANK = {"free": 0, "pro": 1, "ultra": 2}


def _norm_voucher(s: str) -> str:
    return re.sub(r"[\s\-_]", "", s).upper()


class RedeemVoucher(BaseModel):
    code: str = Field(min_length=1, max_length=100)


@router.post("/plan/redeem")
async def redeem_voucher(
    request: Request,
    body: RedeemVoucher,
    user: User | None = Depends(current_user),
    db: AsyncSession = Depends(get_db),
):
    """Redeem a voucher code to upgrade the signed-in account's plan."""
    if user is None:
        raise ApiError(401, "not_signed_in", "Sign in to redeem a voucher")
    # The owner's admin code: checked on the server only, only for accounts whose email is on ADMIN_EMAILS.
    # For anyone else it falls through and looks exactly like any other wrong voucher.
    cfg = request.app.state.settings
    if (cfg.admin_code and hmac.compare_digest(body.code.strip().encode(), cfg.admin_code.encode())
            and user.email and user.email.lower() in cfg.admin_email_list):
        user.is_admin = True
        await db.commit()
        await db.refresh(user)
        return {"user": await user_json(db, user, cfg)}
    code = _norm_voucher(body.code)
    timed = _TIMED_VOUCHERS.get(code)
    if timed is not None:
        plan, days = timed
        used = set(filter(None, (user.used_vouchers or "").split(",")))
        if code in used:
            raise ApiError(409, "voucher_used", "This voucher was already used on this account")
        if PLAN_RANK.get(plan, 0) <= PLAN_RANK.get(user.plan or "free", 0):
            # Already on this plan or higher: do not burn the voucher
            raise ApiError(409, "plan_already", "Your plan is already this high or higher")
        user.plan = plan
        user.plan_until = datetime.now(timezone.utc) + timedelta(days=days)
        user.used_vouchers = ",".join(sorted(used | {code}))
        db.add(PlanEvent(user_id=user.id, plan=plan, source=f"voucher:{code}", days=days))
        await db.commit()
        await db.refresh(user)
        return {"user": await user_json(db, user, request.app.state.settings)}
    plan = _SERVER_VOUCHERS.get(code)
    if plan is None:
        raise ApiError(400, "invalid_voucher", "Voucher code not found")
    if PLAN_RANK.get(plan, 0) > PLAN_RANK.get(user.plan or "free", 0):
        user.plan = plan
        user.plan_until = None  # a permanent voucher replaces any timed one
        db.add(PlanEvent(user_id=user.id, plan=plan, source=f"voucher:{code}", days=None))
        await db.commit()
        await db.refresh(user)
    return {"user": await user_json(db, user, request.app.state.settings)}


# ---------- profile: asked once after sign-in, editable on the Account page ----------

class ProfileIn(BaseModel):
    mode: Literal["sign", "voice"]
    age: int = Field(ge=5, le=120)
    purpose: Literal["talk", "family", "learn", "work", "study", "other"]


@router.put("/profile")
async def save_profile(request: Request, body: ProfileIn, user: User | None = Depends(current_user),
                       db: AsyncSession = Depends(get_db)):
    """Save who the person is: sign language user or hearing person, age and what they use Phoenix for."""
    if user is None:
        raise ApiError(401, "not_signed_in", "Sign in to save your profile")
    user.mode, user.age, user.purpose = body.mode, body.age, body.purpose
    await db.commit()
    await db.refresh(user)
    return {"user": await user_json(db, user, request.app.state.settings)}
