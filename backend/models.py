"""SQLAlchemy database models for medical reports."""
from sqlalchemy import Column, String, Integer, Float, DateTime, Text, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid
from database import Base


def generate_uuid():
    """Generate a unique ID."""
    return str(uuid.uuid4())


class User(Base):
    """User model for storing user information."""
    __tablename__ = "users"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    email = Column(String, unique=True, nullable=False, index=True)
    name = Column(String, nullable=True)
    password_hash = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # New user profile columns
    blood_type = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    dob = Column(String, nullable=True)
    gender = Column(String, nullable=True)
    address = Column(Text, nullable=True)
    conditions = Column(Text, nullable=True)
    bmi = Column(Float, nullable=True)
    
    # Relationships
    reports = relationship("Report", back_populates="user", cascade="all, delete-orphan")
    
    def __repr__(self):
        return f"<User(id={self.id}, email={self.email})>"


class Report(Base):
    """Report model for storing medical reports."""
    __tablename__ = "reports"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    filename = Column(String, nullable=False)
    file_content = Column(Text, nullable=False)  # Base64 encoded
    extracted_text = Column(Text, nullable=False)
    upload_date = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    category = Column(String, nullable=False, default="General", index=True)
    health_score = Column(Integer, nullable=False, default=0)
    title = Column(String, nullable=True)
    vault_pinned = Column(Integer, default=False)
    
    # Relationships
    user = relationship("User", back_populates="reports")
    markers = relationship("Marker", back_populates="report", cascade="all, delete-orphan")
    deficiencies = relationship("Deficiency", back_populates="report", cascade="all, delete-orphan")
    warnings = relationship("Warning", back_populates="report", cascade="all, delete-orphan")
    suggestions = relationship("Suggestion", back_populates="report", cascade="all, delete-orphan")
    
    def __repr__(self):
        return f"<Report(id={self.id}, filename={self.filename}, category={self.category})>"


class Marker(Base):
    """Marker model for storing health markers extracted from reports."""
    __tablename__ = "markers"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    report_id = Column(String, ForeignKey("reports.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String, nullable=False, index=True)
    value = Column(String, nullable=False)
    numeric_value = Column(Float, nullable=True)
    unit = Column(String, nullable=True)
    status = Column(String, nullable=False, default="normal")  # low, normal, high
    reference_range = Column(String, nullable=True)
    
    # Relationships
    report = relationship("Report", back_populates="markers")
    
    def __repr__(self):
        return f"<Marker(name={self.name}, value={self.value}, status={self.status})>"


class Deficiency(Base):
    """Deficiency model for storing identified deficiencies."""
    __tablename__ = "deficiencies"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    report_id = Column(String, ForeignKey("reports.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String, nullable=False)
    
    # Relationships
    report = relationship("Report", back_populates="deficiencies")
    
    def __repr__(self):
        return f"<Deficiency(name={self.name})>"


class Warning(Base):
    """Warning model for storing health warnings."""
    __tablename__ = "warnings"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    report_id = Column(String, ForeignKey("reports.id", ondelete="CASCADE"), nullable=False, index=True)
    message = Column(String, nullable=False)
    
    # Relationships
    report = relationship("Report", back_populates="warnings")
    
    def __repr__(self):
        return f"<Warning(message={self.message[:50]})>"


class Suggestion(Base):
    """Suggestion model for storing dietary and health suggestions."""
    __tablename__ = "suggestions"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    report_id = Column(String, ForeignKey("reports.id", ondelete="CASCADE"), nullable=False, index=True)
    text = Column(String, nullable=False)
    
    # Relationships
    report = relationship("Report", back_populates="suggestions")
    
    def __repr__(self):
        return f"<Suggestion(text={self.text[:50]})>"


class Medication(Base):
    __tablename__ = "medications"
    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String, nullable=False)
    dosage = Column(String, nullable=True)
    frequency = Column(String, nullable=True)
    scheduled_time = Column(String, nullable=True)
    is_active = Column(Integer, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class Appointment(Base):
    __tablename__ = "appointments"
    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    doctor_name = Column(String, nullable=False)
    specialty = Column(String, nullable=True)
    date = Column(DateTime, nullable=True)
    location = Column(String, nullable=True)
    notes = Column(Text, nullable=True)
    status = Column(String, default='upcoming')
    created_at = Column(DateTime, default=datetime.utcnow)

class SymptomCheck(Base):
    __tablename__ = "symptom_checks"
    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    symptoms = Column(Text, nullable=True)
    duration = Column(String, nullable=True)
    severity = Column(String, nullable=True)
    ai_analysis = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class MoodLog(Base):
    __tablename__ = "mood_logs"
    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    mood = Column(String, nullable=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class DietPlan(Base):
    __tablename__ = "diet_plans"
    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    goal = Column(String, nullable=True)
    dietary_type = Column(String, nullable=True)
    allergies = Column(Text, nullable=True)
    deficiencies = Column(Text, nullable=True)
    calories_target = Column(Integer, nullable=True)
    plan_content = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class ChatSession(Base):
    __tablename__ = "chat_sessions"
    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String, nullable=True)
    summary = Column(Text, nullable=True)
    status = Column(String, default='ongoing')
    message_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class ChatHistoryMessage(Base):
    __tablename__ = "chat_history"
    id = Column(String, primary_key=True, default=generate_uuid)
    session_id = Column(String, ForeignKey("chat_sessions.id", ondelete="CASCADE"), nullable=True)
    # The actual chat_history table schema needs to align with whatever was there or we just add it
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    role = Column(String, nullable=False) # user or ai
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
