from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from urllib.parse import quote_plus
from app.core.config import settings

# URL-encode password to safely handle special characters like '@', ':', '/' in the DSN
if settings.DATABASE_URL:
    DATABASE_URL = settings.DATABASE_URL
    if DATABASE_URL.startswith("postgres://"):
        DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+asyncpg://", 1)
    elif DATABASE_URL.startswith("postgresql://"):
        DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://", 1)
else:
    _encoded_password = quote_plus(settings.DB_PASSWORD)
    DATABASE_URL = (
        f"postgresql+asyncpg://{settings.DB_USER}:{_encoded_password}"
        f"@{settings.DB_HOST}:{settings.DB_PORT}/{settings.DB_NAME}"
    )

# libpq handles managed PostgreSQL SSL and channel binding options.
driver_url = DATABASE_URL.replace("postgresql+asyncpg://", "postgresql+psycopg://", 1)
engine = create_async_engine(driver_url, pool_pre_ping=True, connect_args={"connect_timeout": 10})

AsyncSessionLocal = sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)

async def get_db():
    async with AsyncSessionLocal() as session:
        yield session