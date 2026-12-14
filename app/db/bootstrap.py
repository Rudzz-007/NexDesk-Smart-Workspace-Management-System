"""Optional, idempotent bootstrap for an empty demo database."""
from sqlalchemy import select, text
from app.db.session import engine, AsyncSessionLocal
from app.models import Base, Desk

LOCATIONS = {
    "Bangalore": ["Koramangala", "Indiranagar", "Whitefield", "HSR Layout"],
    "Mumbai": ["BKC", "Lower Parel", "Andheri East", "Powai"],
    "Delhi NCR": ["Connaught Place", "Cyber Hub", "Saket", "Noida"],
    "Hyderabad": ["HITEC City", "Gachibowli", "Jubilee Hills"],
    "Pune": ["Hinjewadi", "Baner", "Kharadi"],
    "Chennai": ["OMR", "Guindy", "Anna Nagar"],
    "Kolkata": ["Salt Lake", "New Town"],
    "Ahmedabad": ["Navrangpura", "Satellite"],
    "Jaipur": ["Malviya Nagar", "C-Scheme"],
    "Kochi": ["Kakkanad", "Infopark"],
    "Chandigarh": ["Sector 17", "Sector 34"],
    "Indore": ["Vijay Nagar", "Palasia"],
}

async def bootstrap():
    async with engine.begin() as conn:
        await conn.execute(text("SELECT pg_advisory_xact_lock(692441)"))
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        async with db.begin():
            await db.execute(text("LOCK TABLE desks IN SHARE ROW EXCLUSIVE MODE"))
            if await db.scalar(select(Desk.id).limit(1)) is not None:
                return
            for i, (city, areas) in enumerate(LOCATIONS.items()):
                for j, area in enumerate(areas):
                    for k, extras in enumerate(["Coffee,AC", "Monitor,Standing Desk,Locker"]):
                        db.add(Desk(desk_id=f"DESK-{city[:3].upper()}-{2*j+k+1:02}",
                                    location=f"{area}, {city}", base_price=99+10*((i+j)%7)+50*k,
                                    amenities=f"WiFi,Power,{extras}"))

async def prepare_rates():
    from app.models.desk import CityRate
    async with engine.begin() as conn:
        await conn.execute(text("SELECT pg_advisory_xact_lock(692441)"))
        await conn.run_sync(lambda c: CityRate.__table__.create(c, checkfirst=True))
