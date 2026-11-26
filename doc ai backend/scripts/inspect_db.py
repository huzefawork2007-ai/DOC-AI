import asyncio
import asyncpg
from app.core.config import settings


async def inspect_postgres():
    conn = await asyncpg.connect(
        user=settings.POSTGRES_USER,
        password=settings.POSTGRES_PASSWORD,
        host=settings.POSTGRES_SERVER,
        port=settings.POSTGRES_PORT,
        database=settings.POSTGRES_DB,
    )

    print("=== POSTGRESQL TABLES ===")
    tables = await conn.fetch(
        "SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name;"
    )
    for t in tables:
        print(f"Table: {t['table_name']}")

    print("\n=== FOREIGN KEYS & CASCADE RULES ===")
    fks = await conn.fetch("""
        SELECT
            tc.table_name,
            kcu.column_name,
            ccu.table_name AS foreign_table_name,
            ccu.column_name AS foreign_column_name,
            rc.delete_rule
        FROM information_schema.table_constraints AS tc
        JOIN information_schema.key_column_usage AS kcu
          ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage AS ccu
          ON ccu.constraint_name = tc.constraint_name
        JOIN information_schema.referential_constraints AS rc
          ON rc.constraint_name = tc.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY';
    """)
    for fk in fks:
        print(f"FK: {fk['table_name']}.{fk['column_name']} -> {fk['foreign_table_name']}.{fk['foreign_column_name']} (ON DELETE {fk['delete_rule']})")

    print("\n=== UNIQUE & CHECK CONSTRAINTS ===")
    constraints = await conn.fetch("""
        SELECT tc.table_name, tc.constraint_name, tc.constraint_type
        FROM information_schema.table_constraints tc
        WHERE tc.table_schema = 'public' AND tc.constraint_type IN ('UNIQUE', 'CHECK')
        ORDER BY tc.table_name;
    """)
    for c in constraints:
        print(f"Constraint: {c['table_name']} | {c['constraint_name']} | {c['constraint_type']}")

    await conn.close()


if __name__ == "__main__":
    asyncio.run(inspect_postgres())
