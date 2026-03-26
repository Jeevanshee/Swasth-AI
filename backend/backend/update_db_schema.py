from database import engine
from sqlalchemy import text

def update_schema():
    with engine.connect() as conn:
        try:
            conn.execute(text("ALTER TABLE users ADD COLUMN name VARCHAR;"))
            print("Added name column.")
        except Exception as e:
            print(f"Name column might already exist: {e}")
            
        try:
            conn.execute(text("ALTER TABLE users ADD COLUMN password_hash VARCHAR;"))
            print("Added password_hash column.")
        except Exception as e:
            print(f"Password_hash column might already exist: {e}")
            
        conn.commit()
    print("Schema update complete.")

if __name__ == "__main__":
    update_schema()
