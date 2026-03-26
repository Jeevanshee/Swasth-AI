from fastapi import APIRouter, Depends, HTTPException, Header, Body
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
import jwt
from datetime import datetime
import os

from database import get_db
from models import User, Medication, Appointment, SymptomCheck, MoodLog, DietPlan, ChatSession, ChatHistoryMessage

router = APIRouter()

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "swasth-ai-production-secret-change-this")
ALGORITHM = "HS256"

def get_current_user(authorization: str = Header(None), db: Session = Depends(get_db)) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid token")
    token = authorization.split(" ")[1]
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get("sub")
        if not email:
            raise HTTPException(status_code=401, detail="Invalid token payload")
        user = db.query(User).filter(User.email == email).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        return user
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

# --- PROFILES ---
class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    blood_type: Optional[str] = None
    phone: Optional[str] = None
    dob: Optional[str] = None
    gender: Optional[str] = None
    address: Optional[str] = None
    conditions: Optional[str] = None
    bmi: Optional[float] = None

@router.get("/profile")
def get_profile(user: User = Depends(get_current_user)):
    return {
        "id": user.id, "email": user.email, "name": user.name,
        "blood_type": user.blood_type, "phone": user.phone, "dob": user.dob,
        "gender": user.gender, "address": user.address, "conditions": user.conditions,
        "bmi": user.bmi
    }

@router.put("/profile")
def update_profile(data: ProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    for key, value in data.dict(exclude_unset=True).items():
        setattr(user, key, value)
    db.commit()
    return {"message": "Profile updated"}

# --- MEDICATIONS ---
class MedicationCreate(BaseModel):
    name: str
    dosage: Optional[str] = None
    frequency: Optional[str] = None
    scheduled_time: Optional[str] = None

@router.get("/medications")
def get_medications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    meds = db.query(Medication).filter(Medication.user_id == user.id).all()
    return meds

@router.post("/medications")
def add_medication(data: MedicationCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    med = Medication(user_id=user.id, **data.dict())
    db.add(med)
    db.commit()
    db.refresh(med)
    return med

@router.delete("/medications/{med_id}")
def delete_medication(med_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(Medication).filter(Medication.id == med_id, Medication.user_id == user.id).delete()
    db.commit()
    return {"message": "Deleted"}

# --- APPOINTMENTS ---
class AppointmentCreate(BaseModel):
    doctor_name: str
    specialty: Optional[str] = None
    date: Optional[datetime] = None
    location: Optional[str] = None
    notes: Optional[str] = None

@router.get("/appointments")
def get_appointments(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(Appointment).filter(Appointment.user_id == user.id).all()

@router.post("/appointments")
def add_appointment(data: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # Need to parse ISO string date into datetime safely
    dt = None
    if data.get("date"):
        try:
            dt = datetime.fromisoformat(data["date"].replace("Z", "+00:00"))
        except:
            dt = None
    app = Appointment(
        user_id=user.id,
        doctor_name=data.get("doctor_name", "Unknown"),
        specialty=data.get("specialty"),
        date=dt,
        location=data.get("location"),
        notes=data.get("notes")
    )
    db.add(app)
    db.commit()
    db.refresh(app)
    return app

@router.delete("/appointments/{app_id}")
def delete_appointment(app_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(Appointment).filter(Appointment.id == app_id, Appointment.user_id == user.id).delete()
    db.commit()
    return {"message": "Deleted"}

# --- SYMPTOM CHECKS ---
@router.post("/symptom_checks")
def log_symptom(data: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sc = SymptomCheck(
        user_id=user.id,
        symptoms=data.get("symptoms"),
        duration=data.get("duration"),
        severity=data.get("severity"),
        ai_analysis=data.get("ai_analysis")
    )
    db.add(sc)
    db.commit()
    return {"id": sc.id}

# --- MOOD LOGS ---
@router.post("/mood_logs")
def log_mood(data: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ml = MoodLog(user_id=user.id, mood=data.get("mood"), notes=data.get("notes"))
    db.add(ml)
    db.commit()
    return {"id": ml.id}

@router.get("/mood_logs")
def get_moods(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(MoodLog).filter(MoodLog.user_id == user.id).order_by(MoodLog.created_at.desc()).all()

# --- DIET PLANS ---
@router.post("/diet_plans")
def save_diet_plan(data: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    dp = DietPlan(
        user_id=user.id,
        goal=data.get("goal"),
        dietary_type=data.get("dietary_type"),
        allergies=data.get("allergies"),
        deficiencies=data.get("deficiencies"),
        calories_target=data.get("calories_target"),
        plan_content=data.get("plan_content")
    )
    db.add(dp)
    db.commit()
    return {"id": dp.id}

# --- CHAT SESSIONS ---
@router.get("/chat_sessions")
def get_chat_sessions(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(ChatSession).filter(ChatSession.user_id == user.id).order_by(ChatSession.updated_at.desc()).all()

@router.post("/chat_sessions")
def create_chat_session(data: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cs = ChatSession(user_id=user.id, title=data.get("title", "New Chat"))
    db.add(cs)
    db.commit()
    db.refresh(cs)
    return cs

@router.get("/chat_sessions/{session_id}/messages")
def get_chat_messages(session_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(ChatHistoryMessage).filter(
        ChatHistoryMessage.session_id == session_id,
        ChatHistoryMessage.user_id == user.id
    ).order_by(ChatHistoryMessage.created_at.asc()).all()

@router.post("/chat_sessions/{session_id}/messages")
def add_chat_message(session_id: str, data: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    msg = ChatHistoryMessage(
        session_id=session_id,
        user_id=user.id,
        role=data.get("role", "user"),
        content=data.get("content", "")
    )
    db.add(msg)
    
    # Update session message count and updated_at
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if session:
        session.message_count += 1
        session.updated_at = datetime.utcnow()
        if session.message_count == 1 and data.get("role") == "user":
            session.title = data.get("content", "")[:30] + "..."
    
    db.commit()
    return {"id": msg.id}
