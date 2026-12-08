"""Give or take away Pro or Ultra for a signed-in account, until payments are connected.

    python scripts/set_plan.py someone@gmail.com ultra
    python scripts/set_plan.py someone@gmail.com pro
    python scripts/set_plan.py someone@gmail.com free

Uses DATABASE_URL from .env, the same database the server uses.
"""
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import func, select  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.db import init_db, make_engine, make_sessionmaker  # noqa: E402
from app.models import PlanEvent, User  # noqa: E402


async def main(email: str, plan: str) -> int:
    engine = make_engine(get_settings().database_url)
    await init_db(engine)
    async with make_sessionmaker(engine)() as db:
        users = (await db.scalars(select(User).where(func.lower(User.email) == email.strip().lower()))).all()
        if not users:
            print(f"No account with {email}. Sign in on the site with Google/GitHub first.")
            return 1
        for u in users:
            u.plan = plan
            u.plan_until = None
            db.add(PlanEvent(user_id=u.id, plan=plan, source="script", days=None))
        await db.commit()
    await engine.dispose()
    print(f"{email}: {plan}")
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[2] not in ("free", "pro", "ultra"):
        print(__doc__)
        sys.exit(2)
    sys.exit(asyncio.run(main(sys.argv[1], sys.argv[2])))
