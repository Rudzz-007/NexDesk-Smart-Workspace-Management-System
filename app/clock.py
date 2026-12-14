from datetime import datetime, timedelta, timezone
from sqlalchemy import update
from app.models import Booking

IST = timezone(timedelta(hours=5, minutes=30))

def now():
    return datetime.now(IST).replace(tzinfo=None)

async def release_missed(db):
    # Evaluate on reads and reservations so expiry survives server restarts.
    await db.execute(update(Booking).where(
        Booking.status == "confirmed",
        Booking.start_time <= now() - timedelta(minutes=30)
    ).values(status="no_show", check_in_token=None))
    await db.commit()
