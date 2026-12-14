import sys
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

BASE_DIR = r"C:\Users\Rudra\OneDrive\Desktop\Management System\NexDesk-Smart-Workspace-Management-System"
if BASE_DIR not in sys.path:
    sys.path.append(BASE_DIR)

from app.db.session import get_db
from app.models.booking import Booking
from app.api.deps import get_db, get_current_user, RoleChecker
from app.models.user import User

router = APIRouter(prefix="/analytics", tags=["Analytics"])

@router.get("/summary")
async def get_workspace_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RoleChecker(["admin"]))
):
    """Computes administrative operations metrics for desk capacity utilization platforms."""
    # Total bookings counter
    total_result = await db.execute(select(func.count(Booking.id)))
    total_bookings = total_result.scalar() or 0
    
    # Revenue aggregation matrix
    rev_result = await db.execute(select(func.sum(Booking.final_price)).where(Booking.status.in_(["confirmed","checked_in"])))
    total_revenue = rev_result.scalar() or 0.0
    
    # High-risk no-show monitoring filter
    risk_result = await db.execute(
        select(func.count(Booking.id)).where(Booking.noshow_probability > 0.30)
    )
    high_risk_bookings = risk_result.scalar() or 0

    return {
        "total_reservations_processed": total_bookings,
        "total_revenue_generated_inr": round(total_revenue, 2),
        "high_risk_no_show_alerts": high_risk_bookings,
        "system_utilization_index": "Stable"
    }

from sqlalchemy.dialects.postgresql import insert
from app.models.desk import CityRate, Desk

@router.post("/pricing-override")
async def configure_pricing_override(zone_identifier: str, surge_multiplier: float,
    db: AsyncSession = Depends(get_db), current_user: User = Depends(RoleChecker(["admin"]))):
    if not 0 < surge_multiplier <= 5:
        raise HTTPException(422, "Choose a multiplier above zero and up to 5.")
    cities = {s.split(",")[-1].strip() for s in await db.scalars(select(Desk.location))}
    if zone_identifier not in cities:
        raise HTTPException(404, "Choose an existing city.")
    await db.execute(insert(CityRate).values(city=zone_identifier, multiplier=surge_multiplier)
                     .on_conflict_do_update(index_elements=["city"], set_={"multiplier":surge_multiplier}))
    await db.commit()
    return {"message": "Updated for new reservations."}
