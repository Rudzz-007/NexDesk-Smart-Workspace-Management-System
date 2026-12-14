import sys
import os
from contextlib import asynccontextmanager

# ENVIRONMENT PATH PATCH: Force Python to recognize root directory context
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.auth import router as auth_router
from app.api.bookings import router as bookings_router
from app.api.analytics import router as analytics_router
from app.api.checkin import router as checkin_router  # Advanced Feature Import
from app.api.desks import router as desks_router
from app.api.admin import router as admin_router

# Lifespan verification check for ML service loading
try:
    from app.services.ml_predictor import predictor_service
    HAS_ML_SERVICE = True
except ImportError:
    HAS_ML_SERVICE = False


# LIFESPAN MANAGEMENT: Runs once during server boot/shutdown transitions
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[STARTUP] Bootstrapping NexDesk Backend Services...")
    
    if os.getenv("SEED_DEMO") == "1":
        from app.db.bootstrap import bootstrap
        await bootstrap()
    else:
        from app.db.bootstrap import prepare_rates
        await prepare_rates()
    if HAS_ML_SERVICE:
        print("[ML] Loading serialized Machine Learning models into memory...")
        predictor_service.load_models()
    else:
        print("💡 ML Predictor Service files not found. Skipping weight memory-mapping.")
        
    yield
    print("🛑 Shutting down NexDesk Backend Services...")


# FASTAPI APP INITIALIZATION
app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.1.0",
    description="Production-grade API for workspace management, dynamic pricing, and automated check-in verification.",
    lifespan=lifespan
)


# CROSS-ORIGIN RESOURCE SHARING (CORS) MIDDLEWARE
cors_origins = [origin.strip() for origin in settings.CORS_ORIGINS.split(",")] if settings.CORS_ORIGINS else ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],  # Permits all standard verbs: GET, POST, PUT, DELETE, OPTIONS
    allow_headers=["*"],
)


from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError, InterfaceError
from sqlalchemy.exc import TimeoutError as PoolTimeout

@app.exception_handler(OperationalError)
@app.exception_handler(InterfaceError)
@app.exception_handler(PoolTimeout)
@app.exception_handler(OSError)
async def service_unavailable(request, exc):
    return JSONResponse(status_code=503, content={"detail": "Workspace service unavailable. Please try again shortly."})

# MOUNT ROUTERS
app.include_router(auth_router)
app.include_router(bookings_router)
app.include_router(analytics_router)
app.include_router(checkin_router)  # Advanced Feature Routing Mount
app.include_router(desks_router)
app.include_router(admin_router)


# APPLICATION HEALTH ENGINE
@app.get("/", tags=["Health"])
async def root():
    return {
        "status": "healthy",
        "project": settings.PROJECT_NAME,
        "database_engine": "PostgreSQL (psycopg)",
        "ml_service_ready": HAS_ML_SERVICE
    }