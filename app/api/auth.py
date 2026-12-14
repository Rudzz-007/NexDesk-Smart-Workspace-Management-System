import sys
import os
from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

# Synchronize runtime path context
BASE_DIR = r"C:\Users\Rudra\OneDrive\Desktop\Management System\NexDesk-Smart-Workspace-Management-System"
if BASE_DIR not in sys.path:
    sys.path.append(BASE_DIR)

from app.db.session import get_db
from app.models.user import User
from app.core.security import get_password_hash, verify_password, create_access_token
from app.core.config import settings

router = APIRouter(prefix="/auth", tags=["Authentication"])

from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError

class Signup(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    full_name: str | None = None
    company_name: str | None = None
    usage_type: str | None = None

@router.post("/signup", status_code=201)
async def signup(data: Signup, db: AsyncSession = Depends(get_db)):
    email = data.email.lower()
    if len(data.password.encode()) > 72:
        raise HTTPException(422, "Password must fit in 72 bytes.")
    if await db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise HTTPException(409, "Email already registered. Please sign in.")
    user = User(email=email, role="employee", hashed_password=get_password_hash(data.password),
                full_name=data.full_name, company_name=data.company_name, usage_type=data.usage_type)
    db.add(user)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "Email already registered. Please sign in.")
    return {"user_id": user.id, "email": email}

@router.post("/login")
async def login(form_data: OAuth2PasswordRequestForm = Depends(), db: AsyncSession = Depends(get_db)):
    """Validates user credentials against stored bcrypt values and returns a signed JWT."""
    result = await db.execute(select(User).where(func.lower(User.email) == form_data.username.strip().lower()))
    user = result.scalar_one_or_none()

    if not user or len(form_data.password.encode()) > 72 or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Sign tokens for authenticated sessions
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(subject=user.email, expires_delta=access_token_expires)

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "email": user.email, "full_name": user.full_name, "role": user.role
    }

from pydantic import BaseModel

class GoogleAuthRequest(BaseModel):
    id_token: str

@router.post("/google")
async def google_auth(request: GoogleAuthRequest, db: AsyncSession = Depends(get_db)):
    """Verifies a Google ID token and authenticates or registers the user."""
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Google OAuth is not configured on the server."
        )

    try:
        from google.oauth2 import id_token
        from google.auth.transport import requests as google_requests
        import secrets

        # Verify token using Google's public keys
        from starlette.concurrency import run_in_threadpool
        idinfo = await run_in_threadpool(
            id_token.verify_oauth2_token,
            request.id_token,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID.strip()
        )

        email = idinfo.get("email")
        if not email:
            raise ValueError("Token does not contain an email address")

        if not idinfo.get("email_verified"):
            raise ValueError("Google account email is not verified.")

        result = await db.execute(select(User).where(func.lower(User.email) == email.lower()))
        user = result.scalar_one_or_none()

        if not user:
            # Create a new user with a random unguessable password
            random_pass = secrets.token_urlsafe(32)
            hashed_pass = get_password_hash(random_pass)
            user = User(email=email.lower(), full_name=idinfo.get("name"), hashed_password=hashed_pass, role="employee")
            db.add(user)
            await db.commit()
            await db.refresh(user)

        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(subject=user.email, expires_delta=access_token_expires)

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "email": user.email, "full_name": user.full_name, "role": user.role
        }

    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid Google ID token: {str(e)}"
        )

from fastapi import BackgroundTasks
from itsdangerous import URLSafeTimedSerializer, BadData
import hashlib
from app.services.mailer import mailer_service

reset_signer = URLSafeTimedSerializer(settings.SECRET_KEY, salt="nexdesk-password-reset")

def reset_ready():
    return bool((mailer_service.brevo_ready or (mailer_service.smtp_username and mailer_service.smtp_password)) and
                os.getenv("FRONTEND_URL","").startswith("https://"))

def version(user):
    return hashlib.sha256(user.hashed_password.encode()).hexdigest()

@router.get("/providers")
async def providers():
    client = (settings.GOOGLE_CLIENT_ID or "").strip()
    public_id = client if client.endswith(".apps.googleusercontent.com") else ""
    return {"google": bool(public_id), "google_client_id": public_id, "recovery": reset_ready()}

class RecoveryRequest(BaseModel):
    email: EmailStr

class ResetRequest(BaseModel):
    token: str
    password: str = Field(min_length=6)

@router.post("/forgot-password")
async def forgot_password(data: RecoveryRequest, tasks: BackgroundTasks, db: AsyncSession = Depends(get_db)):
    if not reset_ready():
        raise HTTPException(503, "Email recovery is not configured. Contact your workspace administrator.")
    user = await db.scalar(select(User).where(func.lower(User.email)==data.email.lower()))
    if user:
        token = reset_signer.dumps([user.id, version(user)])
        link = os.environ["FRONTEND_URL"].strip().rstrip("/") + "/login#reset=" + token
        tasks.add_task(mailer_service.send_recovery, user.email, link)
    return {"message": "If your email is registered, look for a reset link. It expires in 15 minutes."}

@router.post("/reset-password")
async def reset_password(data: ResetRequest, db: AsyncSession = Depends(get_db)):
    invalid = HTTPException(400, "This reset link is invalid or expired. Request another one.")
    try:
        uid, fingerprint = reset_signer.loads(data.token, max_age=900)
    except BadData:
        raise invalid
    user = await db.scalar(select(User).where(User.id == uid).with_for_update())
    if not user or version(user) != fingerprint:
        raise invalid
    if len(data.password.encode()) > 72:
        raise HTTPException(422, "Password must fit in 72 bytes.")
    user.hashed_password = get_password_hash(data.password)
    await db.commit()
    return {"message":"Password changed. Sign in with your new password."}
