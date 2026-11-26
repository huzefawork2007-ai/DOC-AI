import asyncio
import asyncpg
from app.core.config import settings


async def reset_postgres():
    conn = await asyncpg.connect(
        user=settings.POSTGRES_USER,
        password=settings.POSTGRES_PASSWORD,
        host=settings.POSTGRES_SERVER,
        port=settings.POSTGRES_PORT,
        database=settings.POSTGRES_DB,
    )
    await conn.execute("DROP SCHEMA public CASCADE; CREATE SCHEMA public;")
    await conn.close()
    print("PostgreSQL public schema reset successfully.")


if __name__ == "__main__":
    asyncio.run(reset_postgres())
