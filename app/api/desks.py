from datetime import date, datetime, time, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.db.session import get_db
from app.models.desk import Desk, CityRate
from app.models.booking import Booking
from app.schemas.desk import DeskListResponse
from app.clock import release_missed

router = APIRouter(prefix="/desks", tags=["Desks"])

def rate(desk, rates):
    city = desk.location.split(",")[-1].strip()
    return round(desk.base_price * rates.get(city, 1), 2)

async def city_rates(db):
    return dict((await db.execute(select(CityRate.city, CityRate.multiplier))).all())

@router.get("/", response_model=DeskListResponse)
async def list_desks(db: AsyncSession = Depends(get_db)):
    desks = (await db.scalars(select(Desk).order_by(Desk.desk_id))).all()
    rates = await city_rates(db)
    return {"total": len(desks), "desks": [
        dict(id=d.id, location=d.location, desk_id=d.desk_id, amenities=d.amenities,
             base_price=rate(d,rates), is_active=d.is_active) for d in desks]}

@router.get("/{desk_id}/busy")
async def busy(desk_id: str, day: date, db: AsyncSession = Depends(get_db)):
    await release_missed(db)
    start = datetime.combine(day, time.min)
    end = start + timedelta(days=1)
    slots = await db.execute(select(Booking.start_time, Booking.end_time).where(
        Booking.desk_id == desk_id, Booking.status.in_(["confirmed","checked_in"]),
        Booking.start_time < end, Booking.end_time > start
    ).order_by(Booking.start_time))
    return [{"start": max(start,a).strftime("%H:%M"),
             "end": b.strftime("%H:%M") if b < end else "24:00"} for a,b in slots]
