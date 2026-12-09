import pytest

from app.auth.providers import Profile

ADMIN_CODE = "1231DIlbek"
OWNER = "owner@example.com"


@pytest.fixture
def settings(settings):
    settings.google_client_ids = "123-web.apps.googleusercontent.com"
    settings.admin_code = ADMIN_CODE
    settings.admin_emails = OWNER
    return settings


@pytest.fixture
def fakes(app):
    def g(token, audiences):
        sub, _, email = token.partition(":")
        return Profile("google", sub, email or None, "Temur", None)

    app.state.verify_google = g


async def signin(client, sub, email):
    r = await client.post("/api/auth/google", json={"id_token": f"{sub}-0123456789abcdef:{email}"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}, r.json()["user"]


async def make_admin(client):
    h, _ = await signin(client, "owner", OWNER)
    r = await client.post("/api/auth/plan/redeem", json={"code": ADMIN_CODE}, headers=h)
    assert r.status_code == 200 and r.json()["user"]["is_admin"] is True
    return h


async def test_admin_code_makes_owner_admin(client, fakes):
    h, user = await signin(client, "owner", OWNER)
    assert user["is_admin"] is False
    r = await client.post("/api/auth/plan/redeem", json={"code": ADMIN_CODE}, headers=h)
    assert r.json()["user"]["is_admin"] is True
    assert (await client.get("/api/auth/me", headers=h)).json()["user"]["is_admin"] is True


async def test_admin_code_is_exact_and_other_emails_cannot_use_it(client, fakes):
    h, _ = await signin(client, "stranger", "stranger@example.com")
    r = await client.post("/api/auth/plan/redeem", json={"code": ADMIN_CODE}, headers=h)
    assert r.status_code == 400 and r.json()["error"]["code"] == "invalid_voucher"  # same as any wrong voucher
    assert (await client.get("/api/admin/overview", headers=h)).status_code == 403
    h2, _ = await signin(client, "owner", OWNER)
    r = await client.post("/api/auth/plan/redeem", json={"code": ADMIN_CODE.lower()}, headers=h2)
    assert r.status_code == 400


async def test_admin_off_without_config(app, client, fakes):
    app.state.settings.admin_code = ""
    h, _ = await signin(client, "owner", OWNER)
    r = await client.post("/api/auth/plan/redeem", json={"code": ""}, headers=h)
    assert r.status_code == 400 or r.status_code == 400
    r = await client.post("/api/auth/plan/redeem", json={"code": " "}, headers=h)
    assert r.status_code == 400


async def test_removing_email_revokes_admin(app, client, fakes):
    h = await make_admin(client)
    assert (await client.get("/api/admin/overview", headers=h)).status_code == 200
    app.state.settings.admin_emails = "someone-else@example.com"
    assert (await client.get("/api/admin/overview", headers=h)).status_code == 403
    assert (await client.get("/api/auth/me", headers=h)).json()["user"]["is_admin"] is False


async def test_admin_api_needs_sign_in(client):
    assert (await client.get("/api/admin/users")).status_code == 401
    assert (await client.post("/api/admin/announcements", json={"kind": "news", "text": "x"})).status_code == 401


async def test_users_list_and_plan_buttons(client, fakes):
    h = await make_admin(client)
    uh, u = await signin(client, "pupil", "pupil@example.com")
    r = await client.post(f"/api/admin/users/{u['id']}/plan", json={"plan": "ultra"}, headers=h)
    assert r.status_code == 200 and r.json()["user"]["plan"] == "ultra"
    assert r.json()["user"]["plan_until"]  # a month by default
    assert (await client.get("/api/auth/me", headers=uh)).json()["user"]["plan"] == "ultra"  # effective at once
    r = await client.post(f"/api/admin/users/{u['id']}/plan", json={"plan": "pro", "days": 30}, headers=h)
    assert r.json()["user"]["plan"] == "pro" and r.json()["user"]["plan_until"]
    r = await client.post(f"/api/admin/users/{u['id']}/plan", json={"plan": "free"}, headers=h)
    assert r.json()["user"]["plan"] == "free" and r.json()["user"]["plan_until"] is None
    lst = (await client.get("/api/admin/users", headers=h, params={"q": "pupil"})).json()
    assert lst["total"] == 1 and lst["users"][0]["email"] == "pupil@example.com"
    assert (await client.post(f"/api/admin/users/{u['id']}/plan", json={"plan": "gold"}, headers=h)).status_code == 400
    r = await client.post("/api/admin/users/not-a-uuid/plan", json={"plan": "pro"}, headers=h)
    assert r.status_code == 404


async def test_non_admin_cannot_give_plans(client, fakes):
    uh, u = await signin(client, "pupil", "pupil@example.com")
    r = await client.post(f"/api/admin/users/{u['id']}/plan", json={"plan": "ultra"}, headers=uh)
    assert r.status_code == 403
    assert (await client.get("/api/auth/me", headers=uh)).json()["user"]["plan"] == "free"


async def test_overview_money_is_honest_and_counts_vouchers(client, fakes):
    h = await make_admin(client)
    uh, _ = await signin(client, "pupil", "pupil@example.com")
    await client.post("/api/auth/plan/redeem", json={"code": "TBA ACADEMY"}, headers=uh)
    o = (await client.get("/api/admin/overview", headers=h)).json()
    assert o["money"]["payments_connected"] is False and o["money"]["real_received"] == 0
    assert o["money"]["vouchers"] == {"count": 1, "worth": 39000}
    assert o["users"]["total"] == 2 and o["users"]["by_plan"]["pro"] == 1


async def test_online_presence(client, fakes):
    h = await make_admin(client)
    uh, u = await signin(client, "pupil", "pupil@example.com")
    await client.get("/api/auth/me", headers=uh)  # the site's heartbeat
    o = (await client.get("/api/admin/overview", headers=h)).json()
    assert o["online"]["now"] == 2
    lst = (await client.get("/api/admin/users", headers=h, params={"online_only": "true"})).json()
    assert lst["total"] == 2 and all(x["online"] for x in lst["users"])


async def test_announcements_flow(client, fakes):
    h = await make_admin(client)
    assert (await client.get("/api/announcements")).json() == {"announcements": []}
    r = await client.post("/api/admin/announcements", headers=h,
                          json={"kind": "news", "title": "Yangi", "text": "Salom hammaga"})
    assert r.status_code == 201
    aid = r.json()["id"]
    pub = (await client.get("/api/announcements")).json()["announcements"]  # no sign-in needed
    assert [a["id"] for a in pub] == [aid] and pub[0]["kind"] == "news"
    r = await client.patch(f"/api/admin/announcements/{aid}", headers=h, json={"active": False})
    assert r.json()["active"] is False
    assert (await client.get("/api/announcements")).json()["announcements"] == []
    assert len((await client.get("/api/admin/announcements", headers=h)).json()["announcements"]) == 1
    assert (await client.delete(f"/api/admin/announcements/{aid}", headers=h)).status_code == 204
    bad = await client.post("/api/admin/announcements", headers=h, json={"kind": "spam", "text": "x"})
    assert bad.status_code == 400
    empty = await client.post("/api/admin/announcements", headers=h, json={"kind": "notice", "text": ""})
    assert empty.status_code == 400


async def test_grant_is_a_month_and_ends_by_itself(app, client, fakes):
    from datetime import datetime, timedelta, timezone

    from sqlalchemy import update

    from app.models import User

    h = await make_admin(client)
    uh, u = await signin(client, "pupil", "pupil@example.com")
    r = await client.post(f"/api/admin/users/{u['id']}/plan", json={"plan": "pro"}, headers=h)
    until = datetime.fromisoformat(r.json()["user"]["plan_until"].replace("Z", "+00:00"))
    assert timedelta(days=29, hours=23) < until - datetime.now(timezone.utc) <= timedelta(days=30)
    # the month passes while nobody is signed in: the panel already shows Free, and so does the person's next request
    async with app.state.sessionmaker() as db:
        await db.execute(update(User).where(User.email == "pupil@example.com")
                         .values(plan_until=datetime.now(timezone.utc) - timedelta(minutes=1)))
        await db.commit()
    o = (await client.get("/api/admin/overview", headers=h)).json()
    assert o["users"]["by_plan"]["pro"] == 0 and o["users"]["by_plan"]["free"] == 2
    row = next(x for x in (await client.get("/api/admin/users", headers=h)).json()["users"] if x["email"] == "pupil@example.com")
    assert row["plan"] == "free" and row["plan_until"] is None
    assert (await client.get("/api/auth/me", headers=uh)).json()["user"]["plan"] == "free"


async def test_expiring_soon_count_and_voucher_is_a_month(client, fakes):
    h = await make_admin(client)
    uh, _ = await signin(client, "pupil", "pupil@example.com")
    r = await client.post("/api/auth/plan/redeem", json={"code": "TBA ACADEMY"}, headers=uh)
    assert r.json()["user"]["plan"] == "pro" and r.json()["user"]["plan_until"]
    _, u2 = await signin(client, "other", "other@example.com")
    await client.post(f"/api/admin/users/{u2['id']}/plan", json={"plan": "ultra", "days": 3}, headers=h)
    o = (await client.get("/api/admin/overview", headers=h)).json()
    assert o["users"]["expiring_7d"] == 1
