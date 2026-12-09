"""Owner's admin panel API (site #admin) and the public announcement feed.

Admin = a signed-in account with users.is_admin AND an email still listed in ADMIN_EMAILS (app/auth/router.py).
Everything here is checked on the server for every request; the site only hides the page.
"""

from __future__ import annotations

import time
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.history import iso_utc
from app.auth.router import is_admin
from app.auth.store import expire_all, providers_of
from app.deps import current_user, get_db
from app.errors import ApiError
from app.models import Announcement, PlanEvent, User

router = APIRouter(tags=["admin"])

ONLINE_WINDOW_S = 150  # the site pings every 30 s while open; 2.5 min without a ping = gone
# List prices of the plans (so'm per month, same as the pricing page). Used only to show what vouchers and
# manual grants are worth. No payment processor is connected, so no real money has been received.
PRICE_M = {"pro": 39_000, "ultra": 89_000}
PLANS = ("free", "pro", "ultra")


async def require_admin(request: Request, user: User | None = Depends(current_user)) -> User:
    if user is None:
        raise ApiError(401, "not_signed_in", "Sign in first")
    if not is_admin(request.app.state.settings, user):
        raise ApiError(403, "forbidden", "Admin only")
    return user


def _online(app) -> dict[str, dict]:
    """uid -> what the person is doing right now: {'sign': bool, 'chat': bool, 'seen': timestamp}."""
    now = time.time()
    out: dict[str, dict] = {}
    for uid, ts in list(app.state.presence.items()):
        if now - ts > ONLINE_WINDOW_S:
            app.state.presence.pop(uid, None)
            continue
        out[uid] = {"sign": False, "chat": False, "seen": ts}
    for s in list(app.state.sign_sessions):
        e = out.setdefault(str(s.client_id), {"sign": False, "chat": False, "seen": now})
        e["sign"], e["seen"] = True, now
    hub = getattr(app.state, "chat_hub", None)
    if hub is not None:
        for p in hub.peers_online():
            if p.uid:
                e = out.setdefault(p.uid, {"sign": False, "chat": False, "seen": now})
                e["chat"], e["seen"] = True, now
    return out


def _worth(plan: str, days: int | None) -> int:
    """List price of what an event gave: days/30 of a month, an open-ended grant counts as one month."""
    month = PRICE_M.get(plan, 0)
    return round(month * (days if days else 30) / 30)


def _user_row(u: User, online: dict[str, dict], providers: list[str]) -> dict:
    o = online.get(str(u.uid))
    return {
        "id": str(u.uid),
        "name": u.name,
        "email": u.email,
        "avatar_url": u.avatar_url,
        "plan": u.plan or "free",
        "plan_until": iso_utc(u.plan_until) if u.plan_until else None,
        "created_at": iso_utc(u.created_at),
        "last_login_at": iso_utc(u.last_login_at),
        "providers": providers,
        "is_admin": bool(u.is_admin),
        "online": o is not None,
        "doing": ([k for k in ("sign", "chat") if o and o[k]]),
    }


@router.get("/api/admin/overview")
async def overview(request: Request, _: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    await expire_all(db)  # plans whose month ended count as Free right now, not when the person next signs in
    online = _online(request.app)
    total = await db.scalar(select(func.count()).select_from(User))
    soon = await db.scalar(select(func.count()).select_from(User).where(
        User.plan_until.is_not(None), User.plan_until <= datetime.now(timezone.utc) + timedelta(days=7)))
    by_plan = {p: 0 for p in PLANS}
    for plan, n in (await db.execute(select(User.plan, func.count()).group_by(User.plan))).all():
        by_plan[plan if plan in by_plan else "free"] += n
    events = (await db.execute(select(PlanEvent).order_by(PlanEvent.id))).scalars().all()
    voucher = {"count": 0, "worth": 0}
    manual = {"count": 0, "worth": 0}
    by_source: dict[str, dict] = {}
    for e in events:
        if e.plan == "free":
            continue
        w = _worth(e.plan, e.days)
        bucket = voucher if e.source.startswith("voucher:") else manual
        bucket["count"] += 1
        bucket["worth"] += w
        row = by_source.setdefault(e.source, {"source": e.source, "count": 0, "worth": 0})
        row["count"] += 1
        row["worth"] += w
    return {
        "online": {
            "now": len(online),
            "signing": sum(1 for o in online.values() if o["sign"]),
            "chatting": sum(1 for o in online.values() if o["chat"]),
            "sign_connections": len(request.app.state.sign_sessions),
        },
        "users": {"total": total or 0, "by_plan": by_plan, "expiring_7d": soon or 0},
        "money": {
            # Honest: no processor is connected, so nothing was really paid. "worth" is list price of
            # vouchers redeemed and plans granted by hand.
            "payments_connected": False,
            "real_received": 0,
            "currency": "UZS",
            "vouchers": voucher,
            "manual": manual,
            "by_source": sorted(by_source.values(), key=lambda r: -r["worth"]),
        },
    }


@router.get("/api/admin/users")
async def users(
    request: Request,
    q: str = Query("", max_length=100),
    plan: Literal["", "free", "pro", "ultra"] = "",
    online_only: bool = False,
    limit: int = Query(200, ge=1, le=500),
    offset: int = Query(0, ge=0),
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    await expire_all(db)
    online = _online(request.app)
    stmt = select(User)
    if q.strip():
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(or_(func.lower(User.email).like(like), func.lower(User.name).like(like)))
    if plan:
        stmt = stmt.where(User.plan == plan)
    if online_only:
        # uids are stored as UUID objects; match on the live set
        ids = [u for u in online]
        import uuid as _uuid
        stmt = stmt.where(User.uid.in_([_uuid.UUID(i) for i in ids] or [_uuid.UUID(int=0)]))
    total = await db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = (await db.scalars(stmt.order_by(User.last_login_at.desc(), User.id.desc()).limit(limit).offset(offset))).all()
    return {
        "total": total or 0,
        "users": [_user_row(u, online, await providers_of(db, u)) for u in rows],
    }


class PlanIn(BaseModel):
    plan: Literal["free", "pro", "ultra"]
    # Every plan is monthly: 30 days unless the admin picks another length. null = no end date (rare).
    days: int | None = Field(30, ge=1, le=3650)


@router.post("/api/admin/users/{uid}/plan")
async def set_plan(uid: str, body: PlanIn, request: Request, _: User = Depends(require_admin),
                   db: AsyncSession = Depends(get_db)):
    """Give Pro or Ultra, or send the account back to Free. Takes effect on the server right away;
    the person's open site picks it up within about 30 seconds (or on refresh)."""
    import uuid as _uuid

    try:
        key = _uuid.UUID(uid)
    except ValueError:
        raise ApiError(404, "not_found", "No such user") from None
    user = await db.scalar(select(User).where(User.uid == key))
    if user is None:
        raise ApiError(404, "not_found", "No such user")
    days = None if body.plan == "free" else body.days
    user.plan = body.plan
    user.plan_until = datetime.now(timezone.utc) + timedelta(days=days) if days else None
    db.add(PlanEvent(user_id=user.id, plan=body.plan, source="admin", days=days))
    await db.commit()
    await db.refresh(user)
    return {"user": _user_row(user, _online(request.app), await providers_of(db, user))}


# ---------- announcements ----------

class AnnouncementIn(BaseModel):
    kind: Literal["news", "notice"]
    title: str = Field("", max_length=100)
    text: str = Field(min_length=1, max_length=1000)
    active: bool = True


class AnnouncementPatch(BaseModel):
    active: bool


def _ann(a: Announcement) -> dict:
    return {"id": a.id, "kind": a.kind, "title": a.title, "text": a.text, "active": a.active,
            "created_at": iso_utc(a.created_at)}


@router.get("/api/announcements")
async def active_announcements(db: AsyncSession = Depends(get_db)):
    """Public. What the site and the apps show when opened: active messages, newest first."""
    rows = await db.scalars(select(Announcement).where(Announcement.active.is_(True))
                            .order_by(Announcement.id.desc()).limit(3))
    return {"announcements": [_ann(a) for a in rows]}


@router.get("/api/admin/announcements")
async def list_announcements(_: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    rows = await db.scalars(select(Announcement).order_by(Announcement.id.desc()).limit(100))
    return {"announcements": [_ann(a) for a in rows]}


@router.post("/api/admin/announcements", status_code=201)
async def create_announcement(body: AnnouncementIn, _: User = Depends(require_admin),
                              db: AsyncSession = Depends(get_db)):
    a = Announcement(kind=body.kind, title=body.title.strip(), text=body.text.strip(), active=body.active)
    db.add(a)
    await db.commit()
    await db.refresh(a)
    return _ann(a)


@router.patch("/api/admin/announcements/{aid}")
async def toggle_announcement(aid: int, body: AnnouncementPatch, _: User = Depends(require_admin),
                              db: AsyncSession = Depends(get_db)):
    a = await db.get(Announcement, aid)
    if a is None:
        raise ApiError(404, "not_found", "No such announcement")
    a.active = body.active
    await db.commit()
    return _ann(a)


@router.delete("/api/admin/announcements/{aid}", status_code=204)
async def delete_announcement(aid: int, _: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    a = await db.get(Announcement, aid)
    if a is None:
        raise ApiError(404, "not_found", "No such announcement")
    await db.delete(a)
    await db.commit()
    return Response(status_code=204)
