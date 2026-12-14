from datetime import timedelta
from uuid import uuid4
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.db.session import get_db
from app.clock import now, release_missed
from app.models import Booking, User
from app.api.deps import get_current_user

router = APIRouter(prefix="/checkin", tags=["Check-in"])

async def reservation(db, user, condition):
    await release_missed(db)
    booking = await db.scalar(select(Booking).where(
        condition, Booking.user_id == user.id
    ).with_for_update())
    if not booking:
        raise HTTPException(404, "Reservation or check-in code not found.")
    if booking.status != "confirmed":
        raise HTTPException(409, "This reservation is no longer awaiting check-in.")
    current = now()
    if current < booking.start_time:
        raise HTTPException(409, "Check-in opens at the start of your reservation (IST).")
    seconds = (booking.start_time + timedelta(minutes=30) - current).total_seconds()
    if seconds <= 0:
        raise HTTPException(410, "The check-in window has closed.")
    return booking, int(seconds)

@router.post("/initialize/{booking_id}")
async def initialize(booking_id: int, db: AsyncSession = Depends(get_db),
                     user: User = Depends(get_current_user)):
    booking, seconds = await reservation(db, user, Booking.id == booking_id)
    booking.check_in_token = uuid4().hex
    await db.commit()
    return {"booking_id": booking.id, "qr_token_string": booking.check_in_token,
            "auto_release_window_seconds": seconds}

@router.post("/verify")
async def verify(token_string: str = Body(embed=True), db: AsyncSession = Depends(get_db),
                 user: User = Depends(get_current_user)):
    booking, _ = await reservation(db, user, Booking.check_in_token == token_string)
    booking.status = "checked_in"
    booking.checked_in_at = now()
    booking.check_in_token = None
    await db.commit()
    return {"status": "Success", "message": f"Checked in at {booking.desk_id}. Enjoy your session!"}
