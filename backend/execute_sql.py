import os
import psycopg2
from urllib.parse import urlparse

# Load actual Database URL dynamically or from .env if needed
from dotenv import load_dotenv
load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

sql_script = """
-- 1. MEDICATIONS
CREATE TABLE IF NOT EXISTS medications (
  id             VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id        VARCHAR REFERENCES users(id) ON DELETE CASCADE,
  name           VARCHAR NOT NULL,
  dosage         VARCHAR,
  frequency      VARCHAR,
  scheduled_time VARCHAR,
  is_active      BOOLEAN DEFAULT true,
  created_at     TIMESTAMP DEFAULT now()
);

-- 2. APPOINTMENTS
CREATE TABLE IF NOT EXISTS appointments (
  id           VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id      VARCHAR REFERENCES users(id) ON DELETE CASCADE,
  doctor_name  VARCHAR NOT NULL,
  specialty    VARCHAR,
  date         TIMESTAMP,
  location     VARCHAR,
  notes        TEXT,
  status       VARCHAR DEFAULT 'upcoming',
  created_at   TIMESTAMP DEFAULT now()
);

-- 3. SYMPTOM CHECKS
CREATE TABLE IF NOT EXISTS symptom_checks (
  id          VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id     VARCHAR REFERENCES users(id) ON DELETE CASCADE,
  symptoms    TEXT,
  duration    VARCHAR,
  severity    VARCHAR,
  ai_analysis TEXT,
  created_at  TIMESTAMP DEFAULT now()
);

-- 4. MOOD LOGS
CREATE TABLE IF NOT EXISTS mood_logs (
  id         VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id    VARCHAR REFERENCES users(id) ON DELETE CASCADE,
  mood       VARCHAR NOT NULL,
  notes      TEXT,
  created_at TIMESTAMP DEFAULT now()
);

-- 5. DIET PLANS
CREATE TABLE IF NOT EXISTS diet_plans (
  id               VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id          VARCHAR REFERENCES users(id) ON DELETE CASCADE,
  goal             VARCHAR,
  dietary_type     VARCHAR,
  allergies        TEXT,
  deficiencies     TEXT,
  calories_target  INT,
  plan_content     TEXT,
  created_at       TIMESTAMP DEFAULT now()
);

-- 6. CHAT SESSIONS
CREATE TABLE IF NOT EXISTS chat_sessions (
  id            VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id       VARCHAR REFERENCES users(id) ON DELETE CASCADE,
  title         VARCHAR,
  summary       TEXT,
  status        VARCHAR DEFAULT 'ongoing',
  message_count INT DEFAULT 0,
  created_at    TIMESTAMP DEFAULT now(),
  updated_at    TIMESTAMP DEFAULT now()
);

-- Add session_id to chat_history
ALTER TABLE chat_history
  ADD COLUMN IF NOT EXISTS session_id VARCHAR
  REFERENCES chat_sessions(id) ON DELETE CASCADE;

-- Add missing columns to users
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS blood_type  VARCHAR,
  ADD COLUMN IF NOT EXISTS phone       VARCHAR,
  ADD COLUMN IF NOT EXISTS dob         VARCHAR,
  ADD COLUMN IF NOT EXISTS gender      VARCHAR,
  ADD COLUMN IF NOT EXISTS address     TEXT,
  ADD COLUMN IF NOT EXISTS conditions  TEXT,
  ADD COLUMN IF NOT EXISTS bmi         FLOAT8;

-- Add missing columns to reports
ALTER TABLE reports
  ADD COLUMN IF NOT EXISTS title        VARCHAR,
  ADD COLUMN IF NOT EXISTS vault_pinned BOOLEAN DEFAULT false;

-- Policy enabling (Ignoring errors if policies already exist)
DO $$
BEGIN
    BEGIN
        ALTER TABLE medications    ENABLE ROW LEVEL SECURITY;
        ALTER TABLE appointments   ENABLE ROW LEVEL SECURITY;
        ALTER TABLE symptom_checks ENABLE ROW LEVEL SECURITY;
        ALTER TABLE mood_logs      ENABLE ROW LEVEL SECURITY;
        ALTER TABLE diet_plans     ENABLE ROW LEVEL SECURITY;
        ALTER TABLE chat_sessions  ENABLE ROW LEVEL SECURITY;
    EXCEPTION WHEN OTHERS THEN NULL;
    END;

    BEGIN
        CREATE POLICY "Own medications"    ON medications    FOR ALL USING (user_id = current_setting('request.jwt.claim.sub', true)::text);
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    BEGIN
        CREATE POLICY "Own appointments"   ON appointments   FOR ALL USING (user_id = current_setting('request.jwt.claim.sub', true)::text);
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    BEGIN
        CREATE POLICY "Own symptom_checks" ON symptom_checks FOR ALL USING (user_id = current_setting('request.jwt.claim.sub', true)::text);
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    BEGIN
        CREATE POLICY "Own mood_logs"      ON mood_logs      FOR ALL USING (user_id = current_setting('request.jwt.claim.sub', true)::text);
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    BEGIN
        CREATE POLICY "Own diet_plans"     ON diet_plans     FOR ALL USING (user_id = current_setting('request.jwt.claim.sub', true)::text);
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    BEGIN
        CREATE POLICY "Own chat_sessions"  ON chat_sessions  FOR ALL USING (user_id = current_setting('request.jwt.claim.sub', true)::text);
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
END $$;
"""

def run_migration():
    if not DATABASE_URL:
        print("Error: DATABASE_URL not found.")
        return
        
    try:
        conn = psycopg2.connect(DATABASE_URL)
        conn.autocommit = True
        cursor = conn.cursor()
        print("Executing SQL migration script on Supabase...")
        cursor.execute(sql_script)
        print("Successfully migrated the schema!")
        cursor.close()
        conn.close()
    except Exception as e:
        print(f"Migration Failed: {e}")

if __name__ == "__main__":
    run_migration()
