from database import engine
from sqlalchemy import text

def fix_db():
    with engine.connect() as conn:
        # We need to run these each in their own committed transaction to avoid the aborted transaction block
        try:
            conn.execute(text("ALTER TABLE users ADD COLUMN password_hash VARCHAR;"))
            conn.commit()
            print("Added password_hash successfully.")
        except Exception as e:
            conn.rollback()
            print("password_hash exists or error:", e)

    with engine.connect() as conn:
        try:
            conn.execute(text("ALTER TABLE users ADD COLUMN name VARCHAR;"))
            conn.commit()
            print("Added name successfully.")
        except Exception as e:
            conn.rollback()
            print("name exists or error:", e)

if __name__ == "__main__":
    fix_db()
