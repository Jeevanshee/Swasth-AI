import os
from main import register_user, RegisterRequest
from database import SessionLocal

def run_debug():
    db = SessionLocal()
    req = RegisterRequest(name="Test", email="test_direct_debug@gmail.com", password="password123")
    try:
        register_user(req, db)
        print("SUCCESS! No exception thrown.")
    except Exception as e:
        import traceback
        print("EXCEPTION RAISED:")
        traceback.print_exc()
    finally:
        db.close()

if __name__ == "__main__":
    run_debug()
