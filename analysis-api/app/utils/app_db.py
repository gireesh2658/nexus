"""Shared singleton asyncpg connection pool for the Nexus Application DB."""
import os
import asyncpg
from app.utils.timescale_writer import clean_pg_url

_app_pool: asyncpg.Pool | None = None


async def get_app_pool() -> asyncpg.Pool:
    """Return a single lazily created, cached asyncpg pool for APP_DATABASE_URL / DATABASE_URL."""
    global _app_pool
    if _app_pool is None:
        db_url = os.getenv("APP_DATABASE_URL") or os.getenv("DATABASE_URL")
        if not db_url:
            raise ValueError("FATAL: APP_DATABASE_URL or DATABASE_URL environment variable is missing.")
        clean_url = clean_pg_url(db_url)
        _app_pool = await asyncpg.create_pool(dsn=clean_url, min_size=1, max_size=5)
    return _app_pool


async def close_app_pool():
    global _app_pool
    if _app_pool is not None:
        await _app_pool.close()
        _app_pool = None
