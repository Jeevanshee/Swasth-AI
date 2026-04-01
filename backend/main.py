import os
import re
import json
import httpx
import requests
import fitz
from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Depends, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, EmailStr
from dotenv import load_dotenv
from sqlalchemy.orm import Session
from typing import List, Optional

# Import database and models
from database import get_db, init_db
from models import Report as ReportModel, User
from services.report_service import ReportService
from services.analysis_service import AnalysisService
from services.category_service import CategoryService
from services.trend_service import TrendService
from services.export_service import ExportService
from services.error_handling import create_error_response, ValidationError
from services.diet_symptom_service import build_weekly_plan, analyze_symptoms
from sqlalchemy import desc as sql_desc

# Load .env file from the backend directory
from pathlib import Path
_env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(_env_path)
if not os.getenv("NVIDIA_API_KEY"):
    load_dotenv()  # fallback: load from cwd

OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2")
NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY", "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").strip()
NVIDIA_API_URL = "https://integrate.api.nvidia.com/v1/chat/completions"

# Groq config (used ONLY by Diet Planner)
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.1-8b-instant")
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"

app = FastAPI(title="Swasth AI Backend")

from routers.user_data import router as user_data_router
app.include_router(user_data_router, prefix="/api", tags=["UserData"])

# ── Global ChromaDB cache ────────────────────────────────────────
_chroma_collection = None

def get_chroma_collection():
    global _chroma_collection
    if _chroma_collection is not None:
        return _chroma_collection
    try:
        import chromadb
        from chromadb.utils import embedding_functions
        CHROMA_DB_PATH = os.path.join(os.path.dirname(__file__), "chroma_db")
        client = chromadb.PersistentClient(path=CHROMA_DB_PATH)
        _chroma_collection = client.get_collection(
            name="medical_encyclopedia",
            embedding_function=embedding_functions.DefaultEmbeddingFunction()
        )
    except Exception as e:
        print(f"ChromaDB init failed: {e}")
        _chroma_collection = None
    return _chroma_collection

# Initialize database on startup
@app.on_event("startup")
async def startup_event():
    init_db()
    get_chroma_collection()  # warm up ChromaDB cache at startup

# CORS setup
origins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")

def strip_thinking(text: str) -> str:
    if not text:
        return ""
    text = re.sub(r"<think>[\s\S]*?</think>", "", text, flags=re.IGNORECASE)
    text = re.sub(
        r"(?im)^(?:Thinking Process|Let me think|Internal Reasoning|"
        r"Chain of Thought|Reasoning Process|My Thinking)\s*:\s*[\s\S]*?"
        r"(?:\d+\.\s+(?:\*\*?)?(?:Drafting|Finalizing)[^\n]*\n|\n{2,}(?:[A-Z][a-z]|#|\- )|$)",
        "",
        text,
    )
    text = re.sub(
        r"(?m)^Thinking Process[\s\S]*?(?:Drafting the Response|Finalizing the Response)[^\n]*\n",
        "",
        text,
        flags=re.IGNORECASE
    )
    text = re.sub(
        r"(?s)^\s*(?:\d+\.\s+(?:\*\*)?"
        r"(?:Analyze|Determine|Draft|Review|Plan|Outline|Understand|Identify|Refin)"
        r"[^*]*(?:\*\*)?[\s\S]*?)(?=\n{2,}(?:[A-Z][a-z]|#|\- )|\Z)",
        "",
        text,
    )
    text = re.sub(
        r"(?m)^\*\s*(?:System Instructions?|Context|User Profile|User Query|"
        r"Goal|Objective|Background|Safety|Compliance)\s*:.*$",
        "",
        text,
    )
    text = re.sub(r"(?im)^\d+\.\s+(?:\*\*)?Finalizing(?: the text)?:?(?:\*\*)?\s*\n?", "", text)
    text = re.sub(r"(?m)^\*?Draft:?\*?\s*\n", "", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r'(?:^"|"$)', '', text.strip()).strip()
    text = re.sub(r'"\s*\n+\s*"', '\n\n', text)
    return text.strip()

CHAT_SYSTEM_PROMPT = """You are Swasth AI, a warm and empathetic health assistant for Indian users.

## STRICT OUTPUT RULES
- Output ONLY the final answer. No thinking, no planning, no reasoning steps.
- NEVER write "Thinking Process", "Analyze the Request", "Review the Reference", or any numbered planning steps.
- NEVER show drafts, internal notes, or meta-commentary.
- Begin your reply DIRECTLY with the answer. No preamble.

## RESPONSE FORMAT
Always structure your reply using clean Markdown:
- ## for the main topic heading
- ### for subsections (Symptoms, Causes, Types, Treatment, Prevention)
- Use bullet points ( - item ) for all lists
- Use **bold** for important medical terms
- Use > blockquote for disclaimers and warnings
- Keep each bullet to one short sentence
- Add a blank line between sections

## TONE
- Warm, friendly, and empathetic — like a knowledgeable friend
- Simple English, no medical jargon
- Mention Indian context where relevant (monsoon season, common Indian diseases)
- Never give a definitive diagnosis
- Always recommend consulting a doctor for personal symptoms"""

class ChatRequest(BaseModel):
    query: str
    history: List[dict] = []

class EstimateCaloriesRequest(BaseModel):
    food: str


class ReportSummaryRequest(BaseModel):
    text: str
    marker_context_block: Optional[str] = ""
    deficiencies: List[str] = []
    warnings: List[str] = []
    markers: List[dict] = []
    # Optional: frontend can override prompts and NVIDIA parameters
    system_prompt: Optional[str] = None
    user_message: Optional[str] = None
    temperature: float = 0.2
    max_tokens: int = 1500
    enable_thinking: bool = False


class SymptomAnalyzeRequest(BaseModel):
    symptoms: List[str]
    duration: str = ""
    severity: int = 5


class DietGenerateRequest(BaseModel):
    system_prompt: Optional[str] = None
    user_message: str
    temperature: float = 0.4
    max_tokens: int = 4000
    enable_thinking: bool = False


class MentalHealthFeedbackRequest(BaseModel):
    mood: Optional[str] = None
    answers: List[dict]  # [{question: str, answer: str}]

@app.post("/api/mental-health/feedback")
async def generate_mental_health_feedback(req: MentalHealthFeedbackRequest):
    if not GROQ_API_KEY:
        raise HTTPException(status_code=503, detail="GROQ_API_KEY is not configured on backend.")
    
    prompt = f"User mood: {req.mood}\nAnswers:\n"
    for item in req.answers:
        prompt += f"Q: {item.get('question', '')}\nA: {item.get('answer', '')}\n"
    
    system_prompt = "You are a warm, empathetic mental health companion. Provide brief, actionable, and supportive feedback focusing on mindfulness or stress release. Output ONLY a clean string of text. Keep it under 150 words. Do not diagnose."
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                GROQ_URL,
                headers={"Authorization": f"Bearer {GROQ_API_KEY}", "Content-Type": "application/json"},
                json={
                    "model": GROQ_MODEL,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": prompt}
                    ],
                    "temperature": 0.5,
                    "max_tokens": 300,
                },
            )
            resp.raise_for_status()
            raw = resp.json()["choices"][0]["message"]["content"]
            
        import re
        cleaned = re.sub(r"^```[\w]*\s*\n?", "", raw)
        cleaned = re.sub(r"\n```\s*$", "", cleaned).strip()
        return {"feedback": cleaned}
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Feedback generation failed: {str(e)}")
import jwt
import bcrypt
from datetime import datetime, timedelta
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "swasth-ai-production-secret-change-this")
ALGORITHM = "HS256"

class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

@app.post("/api/register")
def register_user(req: RegisterRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email).first()
    if user:
        raise HTTPException(status_code=400, detail="Email already registered")
    safe_password = str(req.password)[:71]
    hashed_password = bcrypt.hashpw(safe_password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    new_user = User(email=req.email, name=req.name, password_hash=hashed_password)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    token = jwt.encode(
        {"sub": new_user.email, "exp": datetime.utcnow() + timedelta(days=7)},
        JWT_SECRET_KEY,
        algorithm=ALGORITHM
    )
    return {"token": token, "user": {"email": new_user.email, "name": new_user.name}}

@app.post("/api/login")
def login_user(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email).first()
    safe_password = str(req.password)[:71]
    if not user or not user.password_hash:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not bcrypt.checkpw(safe_password.encode('utf-8'), user.password_hash.encode('utf-8')):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = jwt.encode(
        {"sub": user.email, "exp": datetime.utcnow() + timedelta(days=7)},
        JWT_SECRET_KEY,
        algorithm=ALGORITHM
    )
    return {"token": token, "user": {"email": user.email, "name": user.name}}

def get_or_create_user(db: Session, email: str, name: str = None):
    user = db.query(User).filter(User.email == email).first()
    if not user:
        user = User(email=email, name=name)
        db.add(user)
        db.commit()
        db.refresh(user)
    elif name and not user.name:
        user.name = name
        db.commit()
        db.refresh(user)
    return user

ACTIVITY_MULTIPLIERS = {"sedentary": 1.2, "moderate": 1.55, "active": 1.725}
GOAL_CALORIE_DELTA = {"weight_loss": -500, "weight_gain": +500, "maintenance": 0}

def calculate_bmr(age: int, weight_kg: float, height_cm: float) -> int:
    return int(10 * weight_kg + 6.25 * height_cm - 5 * age + 5)


class WeeklyDietRequest(BaseModel):
    email: EmailStr
    age: Optional[int] = None
    weight_kg: Optional[float] = None
    height_cm: Optional[float] = None
    goal: Optional[str] = None
    preference: Optional[str] = None
    activity_level: Optional[str] = "moderate"
    allergies: Optional[str] = None
    medical_conditions: Optional[str] = None


def extract_calories(text: str) -> int | None:
    """Extract a calorie number from LLM response."""
    # Look for numbers (with optional commas/decimals) - take the first plausible one
    matches = re.findall(r'\b(\d{1,4})\b', text)
    for m in matches:
        n = int(m)
        if 1 <= n <= 3000:  # Plausible calorie range
            return n
    return None


@app.get("/")
def read_root():
    return {"message": "Welcome to Swasth AI Backend"}


@app.get("/api/health")
def api_health():
    """Check if NVIDIA API is configured (for diet/symptom/report AI features)."""
    return {"nvidia_configured": bool(NVIDIA_API_KEY)}


@app.post("/estimate-calories")
async def estimate_calories(req: EstimateCaloriesRequest):
    """Use Ollama to estimate calories for a food/meal description."""
    if not req.food or not req.food.strip():
        raise HTTPException(status_code=400, detail="Food description is required")

    prompt = f"""Estimate the total calories for this food or meal. Consider typical serving sizes.
Reply with ONLY a single number (no units, no explanation, no other text). Just the calorie count.

Food/meal: {req.food.strip()}"""

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                f"{OLLAMA_URL}/api/chat",
                json={
                    "model": OLLAMA_MODEL,
                    "messages": [{"role": "user", "content": prompt}],
                    "stream": False,
                },
            )
            resp.raise_for_status()
            data = resp.json()
    except httpx.ConnectError:
        raise HTTPException(
            status_code=503,
            detail="Ollama is not running. Start it with: ollama run llama3.2"
        )
    except httpx.HTTPStatusError as e:
        raise HTTPException(status_code=502, detail=f"Ollama error: {str(e)}")

    content = data.get("message", {}).get("content", "")
    calories = extract_calories(content)
    if calories is None:
        raise HTTPException(
            status_code=502,
            detail=f"Could not parse calories from Ollama response: {content[:200]}"
        )
    return {"calories": calories, "food": req.food.strip()}


@app.post("/chat")
async def chat_response(req: ChatRequest):
    groq_key = os.getenv("GROQ_API_KEY", GROQ_API_KEY).strip()
    if not groq_key:
        raise HTTPException(status_code=503, detail="GROQ_API_KEY not configured.")

    try:
        # Use cached ChromaDB collection (initialized at startup)
        context_block = "No offline medical encyclopedia data available."
        collection = get_chroma_collection()
        if collection is not None:
            try:
                results = collection.query(query_texts=[req.query], n_results=3)
                contexts = results['documents'][0] if results.get('documents') else []
                context_block = "\n\n---\n\n".join(contexts)
            except Exception as e:
                print(f"ChromaDB lookup failed: {e}")

        rag_system_prompt = f"""You are Swasth AI, a friendly and knowledgeable health assistant 
built for Indian users. You help users understand symptoms, suggest 
when to see a doctor, provide general wellness advice, and answer 
health-related questions. Always be empathetic, clear, and 
conservative — when in doubt, recommend consulting a doctor. 
Never diagnose definitively. Always add a brief disclaimer. 
You are aware of common Indian health conditions, diet, and lifestyle.

**FORMATTING RULES (STRICT):**
- Use `###` headers and `-` bullets
- NO blank lines between bullet points
- NO blank lines between sections
- Compact format only — no padding, no spacing, no extra newlines
- Be thorough but tight

Use the medical encyclopedia context provided below to help answer the user's question accurately.
If the context does not contain the answer, rely on your medical knowledge but remain safe and professional.
Do not expose internal reasoning.

Medical Context:
{context_block}
"""
        # Build message history
        messages = [{"role": "system", "content": rag_system_prompt}]
        for m in req.history[-6:]:
            role = m.get("role", "user")
            if role in ("user", "assistant"):
                messages.append({"role": role, "content": m.get("content", "")})
        messages.append({"role": "user", "content": req.query})

        # Call Groq — fast inference
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                GROQ_URL,
                headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
                json={
                    "model": GROQ_MODEL,
                    "messages": messages,
                    "temperature": 0.6,
                    "max_tokens": 1024,
                },
            )
            resp.raise_for_status()
            raw = resp.json()["choices"][0]["message"]["content"]

        cleaned = strip_thinking(raw)
        if not cleaned:
            cleaned = "I'm sorry, I couldn't process that. Please try again."
        return {"response": cleaned}

    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=502, detail=str(e))


@app.post("/api/reports/summarize-text")
async def summarize_report_text(req: ReportSummaryRequest):
    """Generate a concise report summary using NVIDIA NIM chat completions."""
    text = (req.text or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="Report text is required.")

    if not NVIDIA_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="NVIDIA_API_KEY is not configured on backend."
        )

    deficiencies = req.deficiencies or []
    warnings = req.warnings or []
    marker_context = (req.marker_context_block or "").strip()

    def _normalize_unit(u: str | None) -> str:
        if not u:
            return ""
        unit = str(u).strip().lower().replace(" ", "")
        unit = unit.replace("m?l", "ml")
        return unit

    def _to_num(v):
        try:
            if v is None:
                return None
            return float(v)
        except Exception:
            return None

    def _format_num(n: float | None) -> str:
        if n is None:
            return ""
        if abs(n - round(n)) < 1e-9:
            return str(int(round(n)))
        return f"{n:.2f}".rstrip("0").rstrip(".")

    def _clean_markers(markers: List[dict]) -> List[dict]:
        """
        Conflict resolution:
        - If duplicates exist for the same marker, prefer abnormal status.
        - Then prefer entries that include a unit.
        - For Vitamin D, avoid common false value 25 from "25-OH" if another abnormal/unit-backed value exists.
        """
        grouped: dict[str, List[dict]] = {}
        for m in markers or []:
            name = (m.get("name") or "").strip()
            if not name:
                continue
            if name.lower() == "marker name":
                continue
            key = name.lower()
            grouped.setdefault(key, []).append(m)

        cleaned: List[dict] = []
        abnormal_states = {"low", "high", "deficiency", "prediabetes", "diabetes"}

        for key, items in grouped.items():
            def score(item: dict):
                status = str(item.get("status", "")).strip().lower()
                unit = _normalize_unit(item.get("unit"))
                num = _to_num(item.get("num"))
                # Prefer abnormal, then unit-backed, then non-25 for Vitamin D conflicts.
                vitamin_d_bonus = 0
                if key == "vitamin d" and num is not None and abs(num - 25.0) >= 0.01:
                    vitamin_d_bonus = 1
                return (
                    1 if status in abnormal_states else 0,
                    1 if unit else 0,
                    vitamin_d_bonus,
                    1 if num is not None else 0,
                )

            best = sorted(items, key=score, reverse=True)[0]
            cleaned.append(best)

        return cleaned

    cleaned_markers = _clean_markers(req.markers)
    flagged_markers = [
        m for m in cleaned_markers
        if str(m.get("status", "")).strip().lower() in {"low", "high", "deficiency", "prediabetes", "diabetes"}
    ]

    # Prioritize: deficiencies -> high-risk -> borderline (prediabetes)
    def _priority(m: dict) -> int:
        s = str(m.get("status", "")).strip().lower()
        if s in {"deficiency", "low"}:
            return 0
        if s in {"high", "diabetes"}:
            return 1
        if s in {"prediabetes"}:
            return 2
        return 3

    flagged_markers = sorted(flagged_markers, key=_priority)
    marker_lines: List[str] = []
    for m in flagged_markers:
        name = (m.get("name") or "").strip()
        num = _to_num(m.get("num"))
        unit = (m.get("unit") or "").strip()
        status = (m.get("status") or "").strip().lower()
        ref_range = (m.get("reference_range") or "").strip() or "see report"
        display_value = m.get("value")
        if num is not None:
            display_value = f"{_format_num(num)} {unit}".strip()
        marker_lines.append(
            f"- {name}: {display_value} (normal range: {ref_range}) [{status}]"
        )

    deficiencies_str = ", ".join(deficiencies) if deficiencies else "none"
    warnings_str = ", ".join(warnings) if warnings else "none"
    marker_block = "\n".join(marker_lines) if marker_lines else "None flagged in structured data — infer abnormalities only from report text below."

    system_report_analyst = """You are a professional medical report analyst. Analyze the report and output ONLY the final summary with NO thinking process, NO reasoning, NO asterisks, NO markdown symbols.

Use this exact format:

FINDINGS:
- List every abnormal value with actual numbers and normal range

WHAT IT MEANS:
- Explain each finding in simple English

RISK LEVEL: Low / Moderate / High

RECOMMENDATIONS:
- 3 to 5 specific actions the patient should take
- Which specialist to consult

DISCLAIMER: This is AI-generated. Always consult a qualified physician."""

    report_text_clamped = text[:14000]
    default_user_message = f"""Analyze this medical report in detail. Be thorough and professional. Do not skip any abnormal value:

--- Structured validated markers (use these values when present; ignore conflicting duplicates) ---
{marker_block}

Deficiencies (from automated analysis): {deficiencies_str}
Warnings (from automated analysis): {warnings_str}

--- Full report text ---
{report_text_clamped}

Additional extraction context:
{marker_context if marker_context else "none"}
"""

    client_user = (req.user_message or "").strip()
    client_system = (req.system_prompt or "").strip()
    user_message = client_user if client_user else default_user_message
    system_message_final = client_system if client_system else system_report_analyst

    def _sanitize_report_summary(raw: str) -> str:
        s = (raw or "").strip()
        s = re.sub(r"^```[\w]*\s*\n?", "", s)
        s = re.sub(r"\n```\s*$", "", s)
        return s.strip()

    try:
        analysis_service = AnalysisService(NVIDIA_API_KEY)
        summary = await analysis_service.call_nvidia_api_with_retry(
            user_message,
            system_message=system_message_final,
            temperature=req.temperature,
            max_tokens=req.max_tokens,
            enable_thinking=req.enable_thinking,
            model="qwen/qwen3.5-122b-a10b",
        )
        cleaned = _sanitize_report_summary(summary)
        if not cleaned:
            raise HTTPException(status_code=502, detail="Empty summary returned by NVIDIA API.")
        return {"summary": cleaned}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"NVIDIA summarization failed: {str(e)}")


@app.post("/api/symptoms/analyze")
async def analyze_symptoms_nvidia(req: SymptomAnalyzeRequest):
    """
    Symptom triage using NVIDIA NIM (same model/settings pattern as report scanner).
    Returns structured fields for the Symptom Checker UI.
    """
    if not req.symptoms:
        raise HTTPException(status_code=400, detail="At least one symptom is required.")
    if not NVIDIA_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="NVIDIA_API_KEY is not configured on backend.",
        )

    symptoms_lines = "\n".join(f"- {s}" for s in req.symptoms)
    system_symptom = """You are a clinical triage assistant. You do NOT provide a definitive medical diagnosis.
Offer possible differential considerations only. Be concise and safety-first.

Output ONLY one JSON object (no markdown, no code fences). Keys:
- "condition": short label for the most likely differential (not a firm diagnosis)
- "severity": exactly one of "Mild", "Moderate", "Severe"
- "advice": practical self-care steps and when to seek in-person care
- "confidence": integer 0-100 (how well the input matches common patterns)
- "is_emergency": true if emergency care may be needed (e.g., crushing chest pain, stroke signs, severe shortness of breath), else false"""

    user_symptom = f"""Reported symptoms:
{symptoms_lines}

Duration: {req.duration or 'not specified'}
Patient-rated severity (1-10): {req.severity}
"""

    try:
        analysis_service = AnalysisService(NVIDIA_API_KEY)
        raw = await analysis_service.call_nvidia_api_with_retry(
            user_symptom,
            system_message=system_symptom,
            temperature=0.2,
            max_tokens=1500,
            enable_thinking=False,
            model="qwen/qwen3.5-122b-a10b",
        )
        data = parse_json_from_response(raw)
        if not data or not str(data.get("condition", "")).strip():
            raise ValueError("Model returned no usable JSON")

        sev = str(data.get("severity", "Moderate")).strip()
        if sev not in {"Mild", "Moderate", "Severe"}:
            sl = sev.lower()
            if "mild" in sl:
                sev = "Mild"
            elif "severe" in sl:
                sev = "Severe"
            else:
                sev = "Moderate"

        try:
            conf = int(float(data.get("confidence", 50)))
        except (TypeError, ValueError):
            conf = 50
        conf = max(0, min(100, conf))

        return {
            "condition": str(data.get("condition", "See a physician")).strip(),
            "severity": sev,
            "advice": str(data.get("advice", "Consult a qualified physician for evaluation.")).strip(),
            "confidence": conf,
            "is_emergency": bool(data.get("is_emergency", False)),
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Symptom analysis failed: {str(e)}")


@app.post("/api/diet/generate")
async def generate_diet_plan(req: DietGenerateRequest):
    """
    Generate a 7-day AI meal plan using Groq API (llama3-8b-8192).
    """
    groq_key = os.getenv("GROQ_API_KEY", GROQ_API_KEY).strip()
    if not groq_key:
        raise HTTPException(
            status_code=503,
            detail="GROQ_API_KEY is not configured on backend.",
        )

    system_prompt = req.system_prompt or (
        "You are a professional clinical nutritionist. "
        "Generate a complete 7-day meal plan. Output ONLY valid JSON, no markdown, no thinking."
    )

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": req.user_message},
    ]

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(
                GROQ_URL,
                headers={
                    "Authorization": f"Bearer {GROQ_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": GROQ_MODEL,
                    "messages": messages,
                    "max_tokens": req.max_tokens or 4096,
                    "temperature": req.temperature if req.temperature is not None else 0.2,
                },
            )
            resp.raise_for_status()
            raw = resp.json()["choices"][0]["message"]["content"]

        cleaned = (raw or "").strip()
        cleaned = re.sub(r"^```[\w]*\s*\n?", "", cleaned)
        cleaned = re.sub(r"\n```\s*$", "", cleaned).strip()
        return {"result": cleaned}
    except httpx.HTTPStatusError as e:
        raise HTTPException(status_code=502, detail=f"Groq API error: {e.response.text[:300]}")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Diet plan generation failed: {str(e)}")

@app.post("/diet/weekly-plan")
@app.post("/api/diet/weekly-plan")
async def get_weekly_diet_plan(req: WeeklyDietRequest, db: Session = Depends(get_db)):
    user = get_or_create_user(db, req.email)
    age = req.age or getattr(user, 'age', None) or 30
    weight_kg = req.weight_kg or getattr(user, 'weight_kg', None) or 70.0
    height_cm = req.height_cm or getattr(user, 'height_cm', None) or 170.0
    goal = req.goal or getattr(user, 'goal', None) or "maintenance"
    preference = req.preference or getattr(user, 'preference', None) or "vegetarian"
    activity_level = req.activity_level or getattr(user, 'activity_level', None) or "moderate"
    medical_conditions = req.medical_conditions or getattr(user, 'medical_conditions', None) or ""
    allergies_str = req.allergies or getattr(user, 'allergies', None) or ""

    allergens = [a.strip() for a in allergies_str.split(",")
                 if a.strip()] if allergies_str else []
    deficiencies = []
    latest_report = db.query(ReportModel).filter(
        ReportModel.user_id == user.id).order_by(sql_desc(ReportModel.upload_date)).first()
    if latest_report:
        deficiencies = [d.name for d in latest_report.deficiencies]

    bmr = calculate_bmr(int(age), float(weight_kg), float(height_cm))
    tdee = int(bmr * ACTIVITY_MULTIPLIERS.get(activity_level, 1.55))
    target = tdee + GOAL_CALORIE_DELTA.get(goal, 0)
    water_ml = int(float(weight_kg) * 35)

    notes = []
    if medical_conditions:
        notes.append(
            f"⚠️ Medical conditions: {medical_conditions}. Consult your doctor before dietary changes.")
    if goal == "weight_loss":
        notes.append(
            "Eat slowly, avoid processed foods, and keep dinner light.")
    elif goal == "weight_gain":
        notes.append(
            "Include calorie-dense, nutrient-rich foods. Never skip meals.")
    notes.append(f"💧 Drink at least {water_ml//1000:.1f}L of water daily.")
    notes.append("⏰ Eat every 3-4 hours to keep your metabolism active.")

    plan_source = "ai-enhanced"
    
    prompt = f'''You are an expert clinical nutritionist. Create a 7-day meal plan strictly based on these user inputs:
Goal: {goal}, Diet: {preference}, Activity: {activity_level}
Age: {age}, Weight: {weight_kg}kg, Height: {height_cm}cm
Allergies/Restrictions: {allergies_str or 'None'}
Medical Conditions: {medical_conditions or 'None'}
Deficiencies from Lab Reports: {deficiencies or 'None'}

You MUST reply ONLY with a valid JSON object. Do NOT wrap it in markdown. Do NOT add any conversational text.

The JSON MUST have this exact structure:
{{
  "allergen_alerts": ["..."],
  "deficiency_notes": ["..."],
  "general_notes": ["Tip 1", "Tip 2", "Tip 3"],
  "weekly_plan": {{
    "monday": {{
      "breakfast": {{ "type": "Breakfast", "emoji": "🥣", "time": "8:00 AM", "color": "#f59e0b", "name": "...", "foods": ["..."], "cal": 300, "protein": 10, "carbs": 40, "fat": 10 }},
      "lunch": {{ "type": "Lunch", "emoji": "🥗", "time": "1:00 PM", "color": "#10b981", "name": "...", "foods": ["..."], "cal": 400, "protein": 30, "carbs": 40, "fat": 15 }},
      "snack": {{ "type": "Snack", "emoji": "🍎", "time": "4:00 PM", "color": "#8b5cf6", "name": "...", "foods": ["..."], "cal": 150, "protein": 5, "carbs": 20, "fat": 5 }},
      "dinner": {{ "type": "Dinner", "emoji": "🐟", "time": "8:00 PM", "color": "#3b82f6", "name": "...", "foods": ["..."], "cal": 500, "protein": 35, "carbs": 45, "fat": 15 }}
    }},
    "tuesday": {{ ... }},
    "wednesday": {{ ... }},
    "thursday": {{ ... }},
    "friday": {{ ... }},
    "saturday": {{ ... }},
    "sunday": {{ ... }}
  }}
}}
'''

    try:
        groq_key = os.getenv("GROQ_API_KEY", "").strip()
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {groq_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": GROQ_MODEL,
                    "messages": [
                        {"role": "system", "content": "You are a JSON formatting AI. Output purely raw JSON."},
                        {"role": "user", "content": prompt}
                    ],
                    "response_format": {"type": "json_object"},
                    "max_tokens": 5000,
                    "temperature": 0.4,
                },
            )
            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"]
            plan_data = json.loads(content)
            plan_source = "groq-api"
    except Exception as e:
        print(f"Weekly plan Groq generation failed: {e}")
        plan_data = {
            "weekly_plan": {},
            "allergen_alerts": ["AI Generation Failed - Showing local fallback"],
            "deficiency_notes": [],
            "general_notes": []
        }
        plan_source = "local"

    return {
        "email": user.email, "user_name": getattr(user, 'name', "Guest"), "plan_source": plan_source,
        "goal": goal, "preference": preference, "activity_level": activity_level,
        "allergens": allergens, "deficiencies_from_report": deficiencies,
        "calories": {"bmr": bmr, "tdee": tdee, "target": target},
        "macros":   {"protein_g": int((target*0.30)/4), "carbs_g": int((target*0.40)/4), "fat_g": int((target*0.30)/9)},
        "water_ml": water_ml, 
        **(plan_data)
    }



@app.post("/api/mental-health/feedback")
async def mental_health_feedback(req: MentalHealthFeedbackRequest):
    """
    Generate empathetic AI feedback on mental health exercise experience using NVIDIA NIM.
    """
    if not NVIDIA_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="NVIDIA_API_KEY is not configured on backend.",
        )

    # Build Q&A block
    qa_block = "\n".join(
        f"Q: {item.get('question', '')}\nA: {item.get('answer', '(no answer)')}"
        for item in req.answers
    )

    mood_line = f"\nCurrent mood: {req.mood}" if req.mood else ""

    system_prompt = (
        "You are a compassionate mental wellness coach. "
        "The user has shared their experience with mental health exercises. "
        "Give a warm, personalized, encouraging response (3-5 short paragraphs). "
        "Acknowledge what they shared, validate their feelings, highlight their progress, "
        "and offer 2-3 gentle, specific suggestions to deepen their practice. "
        "Do NOT use bullet lists. Use a warm conversational tone. "
        "Avoid generic advice — respond directly to THEIR specific answers."
    )

    user_message = f"Here is my mental health exercise feedback:{mood_line}\n\n{qa_block}"

    try:
        analysis_service = AnalysisService(NVIDIA_API_KEY)
        raw = await analysis_service.call_nvidia_api_with_retry(
            user_message,
            system_message=system_prompt,
            temperature=0.7,
            max_tokens=800,
            enable_thinking=False,
            model="qwen/qwen3.5-122b-a10b",
        )
        cleaned = (raw or "").strip()
        cleaned = re.sub(r"^```[\w]*\s*\n?", "", cleaned)
        cleaned = re.sub(r"\n```\s*$", "", cleaned).strip()
        if not cleaned:
            raise HTTPException(status_code=502, detail="Empty response from NVIDIA API.")
        return {"feedback": cleaned}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Mental health feedback failed: {str(e)}")


@app.get("/appointments")
def get_appointments():
    return [
        {"id": 1, "doctor": "Dr. Sharma", "specialty": "Cardiologist", "date": "2023-10-25", "time": "10:00 AM"},
        {"id": 2, "doctor": "Dr. Gupta", "specialty": "Dentist", "date": "2023-10-28", "time": "02:00 PM"},
    ]


def extract_text_from_pdf(pdf_bytes: bytes) -> str:
    """Extract all text from PDF bytes using PyMuPDF."""
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        text = ""
        for page in doc:
            text += page.get_text()
        doc.close()
        return text.strip()
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"PDF extraction failed: {str(e)}")


def call_nvidia_api(prompt: str, token: str) -> str:
    """Call NVIDIA API and return raw generated text."""
    invoke_url = "https://integrate.api.nvidia.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "text/event-stream"
    }
    SYSTEM_PROMPT_ADDITION = (
        "STRICT RULE: Do NOT output any thinking, reasoning steps, planning notes, "
        "or internal deliberation. Output ONLY the final response directly. "
        "Never write 'Thinking Process:', numbered steps, or draft sections. "
        "Start your reply immediately with the actual answer."
    )
    payload = {
        "model": "meta/llama-3.1-8b-instruct",
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT_ADDITION},
            {"role": "user", "content": prompt}
        ],
        "max_tokens": 1200,
        "temperature": 0.6,
        "top_p": 0.95,
        "stream": True,
        "chat_template_kwargs": {"enable_thinking": False}
    }
    resp = requests.post(invoke_url, headers=headers, json=payload, stream=True, timeout=120)
    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail=f"NVIDIA API error: {resp.text[:300]}")
        
    full_text = ""
    for line in resp.iter_lines():
        if line:
            decoded_line = line.decode("utf-8").strip()
            if decoded_line.startswith("data:"):
                data_str = decoded_line[5:].strip()
                if data_str == "[DONE]":
                    continue
                try:
                    data_json = json.loads(data_str)
                    if "choices" in data_json and len(data_json["choices"]) > 0:
                        delta = data_json["choices"][0].get("delta", {})
                        text_bit = delta.get("content", "") or ""
                        full_text += text_bit
                except json.JSONDecodeError:
                    pass
                    
    if not full_text:
        raise HTTPException(status_code=502, detail="NVIDIA API returned an empty response.")
        
    return strip_thinking(full_text)


def parse_json_from_response(raw_text: str) -> dict:
    """Safely extract the first JSON object from an LLM response string."""
    match = re.search(r'\{[\s\S]*\}', raw_text)
    if not match:
        return {}
    try:
        return json.loads(match.group(0))
    except json.JSONDecodeError:
        return {}

@app.post("/analyze-report")
async def analyze_report(
    file: UploadFile = File(...),
    user_email: str = Form(default="guest@swasthai.com"),
    db: Session = Depends(get_db)
):
    """
    Upload a PDF medical report. The backend:
    1. Extracts text with PyMuPDF
    2. Sends to Mistral-7B via HuggingFace
    3. Returns structured insights JSON
    4. Optionally persists to database if user_email provided
    """
    # Validate file type
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")

    pdf_bytes = await file.read()
    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    
    # Validate file size (10MB limit)
    if len(pdf_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File size exceeds 10MB limit.")

    # Step 1: Extract text
    extracted_text = extract_text_from_pdf(pdf_bytes)
    if len(extracted_text) < 30:
        raise HTTPException(status_code=422, detail="Could not extract meaningful text from the PDF.")

    # Step 2: Ensure token is present
    token = NVIDIA_API_KEY

    # Step 3: Analyze with new services (AI when configured, offline fallback otherwise)
    try:
        analysis_service = AnalysisService(token)
        category_service = CategoryService(token)
        
        # Analyze report
        analysis_result = await analysis_service.analyze_report(extracted_text)
        
        # Categorize report
        category, confidence = await category_service.categorize_report(
            extracted_text,
            analysis_result["markers"]
        )
        
        # Optionally persist to database
        report_id = None
        if user_email and user_email != "guest@swasthai.com":
            try:
                report_service = ReportService(db)
                user = await report_service.get_or_create_user(user_email)
                
                analysis_result["category"] = category
                report = await report_service.create_report(
                    user_id=user.id,
                    filename=file.filename,
                    file_content=pdf_bytes,
                    analysis_result=analysis_result
                )
                report_id = report.id
            except Exception as e:
                print(f"Failed to persist report: {e}")
        
        return {
            "filename": file.filename,
            "extracted_text_length": len(extracted_text),
            # Keep enough of the extracted text for downstream summarization.
            # (The analysis service itself still truncates for model token limits.)
            "extracted_text": extracted_text[:12000],
            "markers": analysis_result["markers"],
            "deficiencies": analysis_result["deficiencies"],
            "warnings": analysis_result["warnings"],
            "suggestions": analysis_result["suggestions"],
            "health_score": analysis_result["health_score"],
            "analysis_mode": analysis_result.get("analysis_mode", "unknown"),
            "category": category,
            "category_confidence": confidence,
            "report_id": report_id,
            "summary": f"Extracted {len(analysis_result['markers'])} markers and identified {len(analysis_result['deficiencies'])} deficiencies."
        }
    
    except Exception as e:
        error_response = create_error_response(e)
        raise HTTPException(
            status_code=error_response.get("status_code", 500),
            detail=error_response.get("message", str(e))
        )


# ============================================================================
# NEW API ENDPOINTS FOR ENHANCED REPORT SCANNER
# ============================================================================

# Pydantic models for requests/responses
class ReportResponse(BaseModel):
    id: str
    filename: str
    upload_date: str
    category: str
    health_score: int
    markers: List[dict]
    deficiencies: List[str]
    warnings: List[str]
    suggestions: List[str]

class EmailRequest(BaseModel):
    recipient: EmailStr

# Helper function to convert Report model to dict
def report_to_dict(report: ReportModel) -> dict:
    return {
        "id": report.id,
        "filename": report.filename,
        "upload_date": report.upload_date.isoformat(),
        "category": report.category,
        "health_score": report.health_score,
        "markers": [
            {
                "name": m.name,
                "value": m.value,
                "num": m.numeric_value,
                "unit": m.unit,
                "status": m.status,
                "reference_range": m.reference_range
            }
            for m in report.markers
        ],
        "deficiencies": [d.name for d in report.deficiencies],
        "warnings": [w.message for w in report.warnings],
        "suggestions": [s.text for s in report.suggestions]
    }

@app.post("/api/reports/upload")
async def upload_report(
    file: UploadFile = File(...),
    user_email: str = Form(...),
    db: Session = Depends(get_db)
):
    """
    Upload and analyze a medical report with persistence.
    """
    try:
        # Validate file type
        if not file.filename.lower().endswith(".pdf"):
            raise ValidationError("Only PDF files are accepted.", status_code=400)
        
        # Read file
        pdf_bytes = await file.read()
        if not pdf_bytes:
            raise ValidationError("The uploaded file is empty.", status_code=400)
        
        # Validate file size (10MB limit)
        if len(pdf_bytes) > 10 * 1024 * 1024:
            raise ValidationError("File size exceeds 10MB limit.", status_code=400)
        
        # Extract text
        extracted_text = extract_text_from_pdf(pdf_bytes)
        if len(extracted_text) < 30:
            raise ValidationError(
                "Could not extract meaningful text from the PDF.",
                status_code=422
            )
        
        # Initialize services.
        token = NVIDIA_API_KEY
        
        analysis_service = AnalysisService(token)
        category_service = CategoryService(token)
        report_service = ReportService(db)
        
        # Analyze report
        analysis_result = await analysis_service.analyze_report(extracted_text)
        
        # Categorize report
        category, confidence = await category_service.categorize_report(
            extracted_text,
            analysis_result["markers"]
        )
        analysis_result["category"] = category
        
        # Get or create user
        user = await report_service.get_or_create_user(user_email)
        
        # Store report
        report = await report_service.create_report(
            user_id=user.id,
            filename=file.filename,
            file_content=pdf_bytes,
            analysis_result=analysis_result
        )
        
        return {
            "success": True,
            "report": report_to_dict(report),
            "message": f"Report analyzed successfully. Category: {category}"
        }
        
    except ValidationError as e:
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        error_response = create_error_response(e)
        raise HTTPException(
            status_code=error_response.get("status_code", 500),
            detail=error_response
        )

@app.get("/api/reports")
async def get_reports(
    user_email: str = Query(...),
    category: Optional[str] = Query(None),
    limit: int = Query(10, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """
    List reports with pagination and optional category filter.
    """
    try:
        report_service = ReportService(db)
        
        # Get user
        user = await report_service.get_or_create_user(user_email)
        
        # Get reports
        reports = await report_service.get_reports(
            user_id=user.id,
            category=category,
            limit=limit,
            offset=offset
        )
        
        # Get total count
        total = report_service.get_report_count(user.id, category)
        
        return {
            "reports": [report_to_dict(r) for r in reports],
            "total": total,
            "limit": limit,
            "offset": offset
        }
        
    except Exception as e:
        error_response = create_error_response(e)
        raise HTTPException(
            status_code=error_response.get("status_code", 500),
            detail=error_response
        )

@app.get("/api/reports/{report_id}")
async def get_report(
    report_id: str,
    user_email: str = Query(...),
    db: Session = Depends(get_db)
):
    """
    Get single report by ID.
    """
    try:
        report_service = ReportService(db)
        user = await report_service.get_or_create_user(user_email)
        
        report = await report_service.get_report_by_id(report_id, user.id)
        
        if not report:
            raise HTTPException(status_code=404, detail="Report not found")
        
        return report_to_dict(report)
        
    except HTTPException:
        raise
    except Exception as e:
        error_response = create_error_response(e)
        raise HTTPException(
            status_code=error_response.get("status_code", 500),
            detail=error_response
        )

@app.delete("/api/reports/{report_id}")
async def delete_report(
    report_id: str,
    user_email: str = Query(...),
    db: Session = Depends(get_db)
):
    """
    Delete report with cascade deletion of associated data.
    """
    try:
        report_service = ReportService(db)
        user = await report_service.get_or_create_user(user_email)
        
        success = await report_service.delete_report(report_id, user.id)
        
        if not success:
            raise HTTPException(status_code=404, detail="Report not found")
        
        return {"success": True, "message": "Report deleted successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        error_response = create_error_response(e)
        raise HTTPException(
            status_code=error_response.get("status_code", 500),
            detail=error_response
        )

@app.post("/api/reports/compare")
async def compare_reports(
    report_ids: List[str],
    user_email: str = Query(...),
    db: Session = Depends(get_db)
):
    """
    Compare multiple reports (2-4) side-by-side.
    """
    try:
        if len(report_ids) < 2 or len(report_ids) > 4:
            raise ValidationError(
                "Can only compare 2-4 reports",
                status_code=400
            )
        
        report_service = ReportService(db)
        trend_service = TrendService(db)
        
        user = await report_service.get_or_create_user(user_email)
        
        # Compare reports
        comparison = trend_service.compare_reports(user.id, report_ids)
        
        return {
            "comparison": comparison,
            "report_count": len(report_ids)
        }
        
    except ValidationError as e:
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        error_response = create_error_response(e)
        raise HTTPException(
            status_code=error_response.get("status_code", 500),
            detail=error_response
        )

@app.get("/api/reports/trends")
async def get_trends(
    user_email: str = Query(...),
    time_period: str = Query("all", pattern="^(3m|6m|1y|all)$"),
    db: Session = Depends(get_db)
):
    """
    Get trend analysis for all markers.
    """
    try:
        report_service = ReportService(db)
        trend_service = TrendService(db)
        
        user = await report_service.get_or_create_user(user_email)
        
        # Get all trends
        trends = trend_service.get_all_trends(user.id, time_period)
        
        # Convert to serializable format
        trends_data = {}
        for marker_name, trend in trends.items():
            trends_data[marker_name] = {
                "marker_name": trend.marker_name,
                "direction": trend.direction,
                "data_points": trend.data_points,
                "concerning": trend.concerning
            }
        
        # Get concerning markers
        concerning = trend_service.identify_concerning_trends(trends)
        
        return {
            "trends": trends_data,
            "concerning_markers": concerning,
            "time_period": time_period
        }
        
    except Exception as e:
        error_response = create_error_response(e)
        raise HTTPException(
            status_code=error_response.get("status_code", 500),
            detail=error_response
        )

@app.post("/api/reports/{report_id}/export/pdf")
async def export_pdf(
    report_id: str,
    user_email: str = Query(...),
    db: Session = Depends(get_db)
):
    """
    Generate and return PDF export of report.
    """
    try:
        report_service = ReportService(db)
        export_service = ExportService()
        
        user = await report_service.get_or_create_user(user_email)
        report = await report_service.get_report_by_id(report_id, user.id)
        
        if not report:
            raise HTTPException(status_code=404, detail="Report not found")
        
        # Generate PDF
        pdf_content = await export_service.generate_pdf(report)
        
        # Return PDF as response
        return Response(
            content=pdf_content,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename={report.filename}_analysis.pdf"
            }
        )
        
    except HTTPException:
        raise
    except Exception as e:
        error_response = create_error_response(e)
        raise HTTPException(
            status_code=error_response.get("status_code", 500),
            detail=error_response
        )

@app.post("/api/reports/{report_id}/export/email")
async def export_email(
    report_id: str,
    email_request: EmailRequest,
    user_email: str = Query(...),
    db: Session = Depends(get_db)
):
    """
    Send report analysis via email.
    """
    try:
        report_service = ReportService(db)
        export_service = ExportService()
        
        user = await report_service.get_or_create_user(user_email)
        report = await report_service.get_report_by_id(report_id, user.id)
        
        if not report:
            raise HTTPException(status_code=404, detail="Report not found")
        
        # Generate PDF
        pdf_content = await export_service.generate_pdf(report)
        
        # Send email
        success = await export_service.send_email(
            recipient=email_request.recipient,
            report=report,
            pdf_content=pdf_content
        )
        
        if not success:
            raise HTTPException(
                status_code=500,
                detail="Failed to send email after multiple attempts"
            )
        
        return {
            "success": True,
            "message": f"Report sent to {email_request.recipient}"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        error_response = create_error_response(e)
        raise HTTPException(
            status_code=error_response.get("status_code", 500),
            detail=error_response
        )

@app.get("/api/categories")
async def get_categories():
    """
    List available report categories.
    """
    return {
        "categories": CategoryService.CATEGORIES
    }

@app.get("/api/reports/category/{category_name}")
async def get_reports_by_category(
    category_name: str,
    user_email: str = Query(...),
    limit: int = Query(10, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """
    Filter reports by category.
    """
    return await get_reports(
        user_email=user_email,
        category=category_name,
        limit=limit,
        offset=offset,
        db=db
    )
