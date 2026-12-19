import asyncio
import os
import asyncpg
from dotenv import load_dotenv

load_dotenv()


async def check():
    db_url = os.getenv("APP_DATABASE_URL") or os.getenv("DATABASE_URL")
    if not db_url:
        raise RuntimeError("Set APP_DATABASE_URL or DATABASE_URL in environment/.env before running check_db_tables.py")
    clean_url = db_url.split("?")[0]
    conn = await asyncpg.connect(clean_url)
    tables = ['User', 'Meeting', 'Participant', 'MeetingSummary', 'Transcription', 'meeting_telemetry', 'focus_events', 'participant_baselines']
    print("--- POSTGRESQL / TIMESCALEDB ROW COUNT AUDIT ---")
    for t in tables:
        try:
            cnt = await conn.fetchval(f'SELECT count(*) FROM "{t}"')
            print(f"Table '{t}': {cnt} rows")
        except Exception as e:
            print(f"Table '{t}': error ({e})")
    await conn.close()


if __name__ == "__main__":
    asyncio.run(check())
