"""Enhanced AI analysis service with improved marker extraction."""
import re
import json
import requests
from typing import List, Dict, Optional, Tuple
from datetime import datetime
from services.error_handling import (
    CircuitBreaker, retry_with_backoff, HuggingFaceAPIError
)
from services.cache_service import analysis_cache


def strip_thinking(text: str) -> str:
    if not text:
        return ""
    text = re.sub(r"<think>[\s\S]*?</think>", "", text, flags=re.IGNORECASE)
    text = re.sub(
        r"(?im)^(?:Thinking Process|Let me think|Internal Reasoning|Chain of Thought|"
        r"Reasoning Process|My Thinking)\s*:\s*[\s\S]*?"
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
        r"(?s)^\s*(?:\d+\.\s+(?:\*\*)?(?:Analyze|Determine|Draft|Review|Plan|"
        r"Outline|Understand|Identify|Refin)[^*]*(?:\*\*)?.*?)(?=\n{2,}(?:[A-Z][a-z]|#|\- )|\Z)",
        "",
        text,
    )
    text = re.sub(
        r"(?m)^\*\s*(?:System Instructions?|Context|User Profile|User Query|"
        r"Goal|Objective|Background)\s*:.*$",
        "",
        text,
    )
    text = re.sub(r"(?im)^\d+\.\s+(?:\*\*)?Finalizing(?: the text)?:?(?:\*\*)?\s*\n?", "", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r'(?:^"|"$)', '', text.strip()).strip()
    text = re.sub(r'"\s*\n+\s*"', '\n\n', text)
    return text.strip()

class AnalysisService:
    """Service for AI-powered medical report analysis."""
    
    # Reference ranges for common markers
    REFERENCE_RANGES = {
        "hemoglobin":           {"min": 13.5, "max": 17.5, "unit": "g/dL"},
        "vitamin d":            {"min": 30,   "max": 100,  "unit": "ng/mL"},
        "vitamin b12":          {"min": 200,  "max": 900,  "unit": "pg/mL"},
        "cholesterol":          {"min": 0,    "max": 200,  "unit": "mg/dL"},
        "blood sugar":          {"min": 70,   "max": 99,   "unit": "mg/dL"},
        "glucose":              {"min": 70,   "max": 99,   "unit": "mg/dL"},
        "iron":                 {"min": 60,   "max": 170,  "unit": "µg/dL"},
        "calcium":              {"min": 8.5,  "max": 10.5, "unit": "mg/dL"},
        "sodium":               {"min": 136,  "max": 145,  "unit": "mEq/L"},
        "potassium":            {"min": 3.5,  "max": 5.0,  "unit": "mEq/L"},
        "wbc":                  {"min": 4.5,  "max": 11.0, "unit": "10^3/µL"},
        "rbc":                  {"min": 4.2,  "max": 5.4,  "unit": "10^6/µL"},
        "platelets":            {"min": 150,  "max": 450,  "unit": "10^3/µL"},
        "creatinine":           {"min": 0.6,  "max": 1.2,  "unit": "mg/dL"},
        "bun":                  {"min": 7,    "max": 20,   "unit": "mg/dL"},
        "sgot":                 {"min": 8,    "max": 40,   "unit": "U/L"},
        "sgpt":                 {"min": 7,    "max": 56,   "unit": "U/L"},
        "tsh":                  {"min": 0.4,  "max": 4.0,  "unit": "mIU/L"},
        "hba1c":                {"min": 4.0,  "max": 5.6,  "unit": "%"},
        # Liver function
        "bilirubin direct":     {"min": 0.0,  "max": 0.20, "unit": "mg/dL"},
        "bilirubin total":      {"min": 0.0,  "max": 1.20, "unit": "mg/dL"},
        "alkaline phosphatase": {"min": 40,   "max": 130,  "unit": "U/L"},
        "albumin":              {"min": 3.5,  "max": 5.0,  "unit": "g/dL"},
        "total protein":        {"min": 6.0,  "max": 8.3,  "unit": "g/dL"},
    }
    
    # Marker name normalization mapping
    MARKER_ALIASES = {
        "vit d": "vitamin d",
        "vitd": "vitamin d",
        "vitamin-d": "vitamin d",
        "25oh vitamin d": "vitamin d",
        "vitamin d 25-oh": "vitamin d",
        "vit b12": "vitamin b12",
        "b12": "vitamin b12",
        "cobalamin": "vitamin b12",
        "hb": "hemoglobin",
        "hgb": "hemoglobin",
        "chol": "cholesterol",
        "ldl": "ldl cholesterol",
        "hdl": "hdl cholesterol",
        "trig": "triglycerides",
        "glu": "glucose",
        "na": "sodium",
        "k": "potassium",
        "ca": "calcium",
        "fe": "iron",
        "white blood cells": "wbc",
        "red blood cells": "rbc",
        "plt": "platelets",
        "ast": "sgot",
        "alt": "sgpt",
        "blood urea nitrogen": "bun",
        "a1c": "hba1c",
        "glycated hemoglobin": "hba1c",
        "hb a1c": "hba1c",
        "direct bilirubin": "bilirubin direct",
        "bilirubin-direct": "bilirubin direct",
        "total bilirubin": "bilirubin total",
        "bilirubin-total": "bilirubin total",
        "alp": "alkaline phosphatase",
        "alk phos": "alkaline phosphatase",
    }
    
    def __init__(self, nv_token: str | None):
        """
        Initialize analysis service.
        
        Args:
            nv_token: NVIDIA API token
        """
        self.nv_token = (nv_token or "").strip()
        self.api_url = "https://integrate.api.nvidia.com/v1/chat/completions"
        self.circuit_breaker = CircuitBreaker(failure_threshold=3, timeout=60)
    
    async def analyze_report(self, extracted_text: str) -> Dict:
        """
        Analyze report text using HuggingFace API with caching.
        
        Args:
            extracted_text: Text extracted from PDF
            
        Returns:
            Dictionary with markers, deficiencies, warnings, suggestions, health_score
        """
        # Check cache first
        cached_result = analysis_cache.get(extracted_text)
        if cached_result:
            return cached_result

        # If no NV token is configured, fall back to deterministic extraction.
        # This keeps the app usable out-of-the-box for hackathon/demo environments.
        if not self.nv_token:
            result = self.analyze_report_offline(extracted_text)
            result["analysis_mode"] = "offline"
            analysis_cache.set(extracted_text, result)
            return result
        
        # Limit text to avoid token limits but use one call
        snippet_start = extracted_text[:16000]
        
        # Build prompt
        prompt_start = self._build_analysis_prompt(snippet_start)
        
        # Call NVIDIA API with retry and circuit breaker
        try:
            raw_text_start = await self.call_nvidia_api_with_retry(prompt_start, model="qwen/qwen3.5-122b-a10b")
        except Exception as e:
            # Graceful degradation - offline extraction + warning banner
            offline = self.analyze_report_offline(extracted_text)
            offline["analysis_mode"] = "offline"
            offline["warnings"] = list(offline.get("warnings", [])) + [f"AI analysis unavailable, using offline extraction: {str(e)}"]
            analysis_cache.set(extracted_text, offline)
            return offline

        # Parse JSON responses and merge.
        parsed_start = self._parse_json_from_response(raw_text_start)
        
        # Extract and enhance markers
        markers = [
            *parsed_start.get("markers", [])
        ]
        markers = await self.extract_markers(markers)
        markers = self.validate_marker_ranges(markers)
        
        # Dedupe markers by normalized name (keep last occurrence).
        markers_by_name: Dict[str, Dict] = {}
        for m in markers:
            key = (m.get("name") or "").lower().strip()
            if not key:
                continue
            markers_by_name[key] = m
        markers = list(markers_by_name.values())
        
        # Completeness fallback:
        # If the LLM misses some markers, merge in deterministic regex extraction
        # so we don't skip deficiencies.
        offline_markers = self._extract_markers_from_text(extracted_text)
        offline_markers = self.validate_marker_ranges(offline_markers)
        for om in offline_markers:
            om_key = (om.get("name") or "").lower().strip()
            if not om_key:
                continue
            if om_key not in markers_by_name:
                markers_by_name[om_key] = om
                continue
            existing = markers_by_name[om_key]
            # Fix common Vitamin D artifact:
            # AI sometimes reads "25" from "Vitamin D 25-OH" as the value.
            # Prefer offline-extracted numeric value when this happens.
            if om_key == "vitamin d":
                existing_num = existing.get("num")
                offline_num = om.get("num")
                if (
                    isinstance(existing_num, (int, float))
                    and isinstance(offline_num, (int, float))
                    and abs(float(existing_num) - 25.0) < 0.01
                    and abs(float(offline_num) - 25.0) >= 0.01
                ):
                    markers_by_name[om_key] = om
                    continue
            # Prefer non-normal findings when merging.
            if (existing.get("status") or "").lower() == "normal" and (om.get("status") or "").lower() != "normal":
                markers_by_name[om_key] = om

        markers = list(markers_by_name.values())
        
        # Get other analysis components
        parsed_deficiencies = [
            *parsed_start.get("deficiencies", [])
        ]
        parsed_warnings = [
            *parsed_start.get("warnings", [])
        ]
        parsed_suggestions = [
            *parsed_start.get("suggestions", [])
        ]

        # Derive deficiencies/warnings from normalized marker statuses to avoid LLM omissions.
        derived_deficiencies: List[str] = [
            m.get("name") for m in markers if (m.get("status") or "").lower() in {"low", "deficiency"} and m.get("name")
        ]
        derived_warnings: List[str] = [
            f"High {m.get('name')}" for m in markers if (m.get("status") or "").lower() == "high" and m.get("name")
        ]
        # Custom alerts for prediabetes/diabetes
        derived_warnings.extend([
            f"{m.get('status').title()} risk detected ({m.get('name')})" 
            for m in markers if (m.get("status") or "").lower() in {"prediabetes", "diabetes"} and m.get("name")
        ])

        derived_suggestions: List[str] = []
        for m in markers:
            m_status = (m.get("status") or "normal").lower()
            # Map specific rules engine status to generic logic for suggestions
            if m_status == "deficiency": m_status = "low"
            if m_status in {"prediabetes", "diabetes"}: m_status = "high"
            
            if m_status not in {"low", "high"}:
                continue
            derived_suggestions.extend(
                self._suggestions_for_marker(
                    (m.get("name") or "").lower(),
                    m_status,
                    m.get("num"),
                    unit=m.get("unit"),
                )
            )

        # Merge + de-duplicate while preserving order
        deficiencies = list(dict.fromkeys([*parsed_deficiencies, *derived_deficiencies]))
        warnings = list(dict.fromkeys([*parsed_warnings, *derived_warnings]))
        suggestions = list(dict.fromkeys([*parsed_suggestions, *derived_suggestions]))
        
        # Extract date from report
        report_date = self.extract_date(extracted_text)
        
        # Calculate health score
        health_score = self.calculate_health_score(markers, warnings)
        
        result = {
            "markers": markers,
            "deficiencies": deficiencies,
            "warnings": warnings,
            "suggestions": suggestions,
            "health_score": health_score,
            "extracted_text": extracted_text,
            "report_date": report_date
        }
        result["analysis_mode"] = "ai"
        
        # Cache the result
        analysis_cache.set(extracted_text, result)
        
        return result

    # ---------------------------------------------------------------------
    # Offline deterministic analysis (no external LLM required)
    # ---------------------------------------------------------------------
    def analyze_report_offline(self, extracted_text: str) -> Dict:
        """
        Best-effort marker extraction from raw report text without an LLM.
        Produces the same shape as the AI pipeline so the frontend can render insights.
        """
        markers = self._extract_markers_from_text(extracted_text)
        markers = self.validate_marker_ranges(markers)

        deficiencies: List[str] = []
        warnings: List[str] = []
        suggestions: List[str] = []

        for m in markers:
            status = (m.get("status") or "normal").lower()
            name = (m.get("name") or "").strip()
            name_l = name.lower()
            if status in {"low", "deficiency"}:
                deficiencies.append(name)
            elif status == "high":
                warnings.append(f"High {name}")
            elif status in {"prediabetes", "diabetes"}:
                warnings.append(f"{status.title()} risk detected ({name})")
            
            eval_status = "low" if status == "deficiency" else ("high" if status in {"prediabetes", "diabetes"} else status)
            sugs = self._suggestions_for_marker(name_l, eval_status, m.get("num"), unit=m.get("unit"))
            suggestions.extend(sugs)

        if not markers:
            warnings.append("Could not reliably detect lab markers from the extracted PDF text.")
            suggestions.extend(
                [
                    "Try uploading a text-based PDF (not a scanned image). If it's scanned, run OCR first.",
                    "Ensure the report contains readable values like 'Hemoglobin 13.2 g/dL' or 'Vitamin D: 18 ng/mL'.",
                ]
            )

        # De-duplicate while preserving order
        deficiencies = list(dict.fromkeys(deficiencies))
        warnings = list(dict.fromkeys(warnings))
        suggestions = list(dict.fromkeys(suggestions))

        report_date = self.extract_date(extracted_text)
        health_score = self.calculate_health_score(markers, warnings)

        return {
            "markers": markers,
            "deficiencies": deficiencies,
            "warnings": warnings,
            "suggestions": suggestions,
            "health_score": health_score,
            "extracted_text": extracted_text,
            "report_date": report_date,
        }

    def _extract_markers_from_text(self, text: str) -> List[Dict]:
        """
        Extract common lab markers from text by regex patterns.
        This is intentionally conservative: prefer returning fewer correct markers than many wrong ones.
        """
        candidates: List[Dict] = []

        # Normalize whitespace to help regex across line breaks
        normalized = re.sub(r"[ \t]+", " ", text)

        patterns = [
            ("hemoglobin",           r"\b(?:hemoglobin|hb|hgb)\b\s*[:\-]?\s*([0-9]{1,2}(?:\.[0-9]{1,2})?)\s*(g\/d?l|gm\/d?l|g\s*\/\s*d?l)?"),
            ("vitamin d",            r"\b(?:25[-\s]?oh\s*)?(?:vitamin\s*d|vit\s*d|vitd)(?:\s*(?:25[-\s]?oh|total))?\b[\s:=-]*([0-9]{1,3}(?:\.[0-9]{1,2})?)\s*(ng\/ml|ng\/m?l)?"),
            ("vitamin b12",          r"\b(?:vitamin\s*b[-]?12|vit\s*b[-]?12|b[-]?12|cobalamin)\b[\s:=-]*([0-9]{2,4}(?:\.[0-9]{1,2})?)\s*(pg\/ml|pmol\/l)?"),
            ("cholesterol",          r"\b(?:total\s*cholesterol|cholesterol)\b\s*[:\-]?\s*([0-9]{2,4}(?:\.[0-9]{1,2})?)\s*(mg\/dl|mg\/d?l)?"),
            ("ldl cholesterol",      r"\b(?:ldl(?:\s*cholesterol)?)\b\s*[:\-]?\s*([0-9]{2,4}(?:\.[0-9]{1,2})?)\s*(mg\/dl|mg\/d?l)?"),
            ("hdl cholesterol",      r"\b(?:hdl(?:\s*cholesterol)?)\b\s*[:\-]?\s*([0-9]{2,4}(?:\.[0-9]{1,2})?)\s*(mg\/dl|mg\/d?l)?"),
            ("triglycerides",        r"\b(?:triglycerides|tg)\b\s*[:\-]?\s*([0-9]{2,4}(?:\.[0-9]{1,2})?)\s*(mg\/dl|mg\/d?l)?"),
            ("glucose",              r"\b(?:fasting\s*glucose|glucose|blood\s*sugar|fbs)\b\s*[:\-]?\s*([0-9]{2,4}(?:\.[0-9]{1,2})?)\s*(mg\/dl|mg\/d?l)?"),
            ("iron",                 r"\b(?:iron|serum\s*iron)\b\s*[:\-]?\s*([0-9]{1,4}(?:\.[0-9]{1,2})?)\s*(µg\/dl|ug\/dl|mcg\/dl)?"),
            ("calcium",              r"\b(?:calcium|serum\s*calcium)\b\s*[:\-]?\s*([0-9]{1,2}(?:\.[0-9]{1,2})?)\s*(mg\/dl|mg\/d?l)?"),
            ("sodium",               r"\b(?:sodium|na)\b\s*[:\-]?\s*([0-9]{2,3}(?:\.[0-9]{1,2})?)\s*(meq\/l|mmol\/l)?"),
            ("potassium",            r"\b(?:potassium|k)\b\s*[:\-]?\s*([0-9]{1,2}(?:\.[0-9]{1,2})?)\s*(meq\/l|mmol\/l)?"),
            ("wbc",                  r"\b(?:wbc|white\s*blood\s*cells?|leukocytes?)\b[\s:=-]*([0-9]{1,2}(?:\.[0-9]{1,2})?)"),
            ("rbc",                  r"\b(?:rbc|red\s*blood\s*cells?|erythrocytes?)\b[\s:=-]*([0-9]{1,2}(?:\.[0-9]{1,2})?)"),
            ("platelets",            r"\b(?:platelets|plt)\b[\s:=-]*([0-9]{2,4}(?:\.[0-9]{1,2})?)"),
            ("creatinine",           r"\b(?:creatinine|creat)\b[\s:=-]*([0-9]{1,2}(?:\.[0-9]{1,2})?)"),
            ("bun",                  r"\b(?:bun|blood\s*urea\s*nitrogen)\b[\s:=-]*([0-9]{1,2}(?:\.[0-9]{1,2})?)"),
            ("sgot",                 r"\b(?:sgot|ast)\b[\s:=-]*([0-9]{1,3}(?:\.[0-9]{1,2})?)"),
            ("sgpt",                 r"\b(?:sgpt|alt)\b[\s:=-]*([0-9]{1,3}(?:\.[0-9]{1,2})?)"),
            ("tsh",                  r"\b(?:tsh|thyroid\s*stimulating\s*hormone|ultrasensitive\s*tsh)\b[\s:=-]*([0-9]{1,2}(?:\.[0-9]{1,3})?)"),
            # HBA1C — also matches "Hb A1C" (with space)
            ("hba1c",               r"\b(?:hb\s*a1c|hba1c|a1c|glycated\s*hemoglobin)\b[\s:=-]*([0-9]{1,2}(?:\.[0-9]{1,2})?)"),
            # Liver function
            ("bilirubin direct",    r"\b(?:direct\s*bilirubin|bilirubin[,\s]*direct)\b[\s:=-]*([0-9]{1,2}(?:\.[0-9]{2,3})?)\s*(mg\/dl)?"),
            ("bilirubin total",     r"\b(?:total\s*bilirubin|bilirubin[,\s]*total|serum\s*bilirubin)\b[\s:=-]*([0-9]{1,2}(?:\.[0-9]{2,3})?)\s*(mg\/dl)?"),
            ("alkaline phosphatase",r"\b(?:alkaline\s*phosphatase|alk\s*phos|alp)\b[\s:=-]*([0-9]{2,4}(?:\.[0-9]{1,2})?)\s*(u\/l|iu\/l)?"),
            ("albumin",             r"\b(?:albumin|serum\s*albumin)\b[\s:=-]*([0-9]{1,2}(?:\.[0-9]{1,2})?)\s*(g\/dl)?"),
            ("total protein",       r"\b(?:total\s*protein|protein\s*total)\b[\s:=-]*([0-9]{1,2}(?:\.[0-9]{1,2})?)\s*(g\/dl)?"),
        ]

        for marker_name, pattern in patterns:
            match = re.search(pattern, normalized, re.IGNORECASE)
            if not match:
                continue

            value = match.group(1)
            unit = (match.group(2) or "").strip() or None
            try:
                num = float(value)
            except ValueError:
                num = None

            # Store with the same keys the frontend expects.
            candidates.append(
                {
                    "name": marker_name.title(),
                    "value": f"{value} {unit}".strip() if unit else str(value),
                    "num": num,
                    "unit": unit,
                    "status": "normal",
                    "reference_range": self._get_reference_range(marker_name),
                }
            )

        return candidates

    def _suggestions_for_marker(
        self,
        name: str,
        status: str,
        numeric_value: Optional[float] = None,
        unit: Optional[str] = None,
    ) -> List[str]:
        """
        Lightweight, non-LLM suggestions. Keep them actionable and safe.
        """
        if status not in {"low", "high"}:
            return []
        if name in {"vitamin d"} and status == "low":
            severity = None
            if isinstance(numeric_value, (int, float)):
                numeric_ng_ml = float(numeric_value)
                unit_norm = (unit or "").lower().strip()
                if unit_norm in {"nmol/l", "nmol\/l"}:
                    numeric_ng_ml = numeric_ng_ml / 2.496
                if numeric_ng_ml < 10:
                    severity = "severe"
                elif numeric_ng_ml < 20:
                    severity = "moderate"
                else:
                    severity = "mild"
            base = [
                "Get daily moderate sunlight exposure (20–30 min).",
                "Discuss Vitamin D supplementation with your doctor (D3 is preferred).",
                "Include Vitamin D rich foods (egg yolk, fortified milk, fatty fish).",
            ]
            if severity == "severe":
                base.insert(0, "🚨 Severely low Vitamin D (< 10 ng/mL) — leads to weak bones, fatigue, and muscle pain. See a doctor immediately.")
            elif severity == "moderate":
                base.insert(0, "⚠️ Low Vitamin D — may cause fatigue and bone weakness. Start supplementation under doctor guidance.")
            return base
        if name in {"vitamin b12", "b12"} and status == "low":
            return [
                "🥛 Include B12-rich foods: milk, eggs, chicken, fish, paneer.",
                "💊 If vegetarian/vegan, a B12 supplement is highly recommended.",
                "Discuss with your doctor — low B12 can cause nerve weakness and fatigue.",
            ]
        if name == "hba1c" and status == "high":
            return [
                "🍬 Reduce sugar and refined carbs (white rice, bread, sweets).",
                "🥗 Prefer whole grains, vegetables, lentils, and lean protein.",
                "🚶 Exercise daily (brisk walk 30–45 min) to improve insulin sensitivity.",
                "📋 Follow up with your doctor for a glucose tolerance test and diabetes management plan.",
            ]
        if name in {"bilirubin direct", "bilirubin total"} and status == "high":
            return [
                "⚠️ Elevated bilirubin can indicate liver stress — consult your doctor promptly.",
                "Avoid alcohol and fatty foods that burden the liver.",
                "Stay hydrated and follow up with liver function tests (LFT).",
            ]
        if name == "alkaline phosphatase" and status == "high":
            return [
                "Mildly elevated Alkaline Phosphatase can be liver or bone related.",
                "Avoid alcohol and complete a full liver function test panel.",
                "Consult a doctor to rule out bone or gallbladder issues.",
            ]
        if name in {"iron"} and status == "low":
            return [
                "Increase iron-rich foods: spinach, lentils, beans, red meat.",
                "Pair iron-rich meals with Vitamin C (lemon juice, amla) for better absorption.",
                "Avoid tea/coffee within 1 hour of iron-rich meals.",
            ]
        if name in {"hemoglobin"} and status == "low":
            return [
                "Discuss possible anemia causes with a clinician; consider iron, B12, and folate evaluation.",
                "Add iron + folate rich foods (leafy greens, legumes).",
            ]
        if name in {"cholesterol", "ldl cholesterol", "triglycerides"} and status == "high":
            return [
                "Reduce saturated/trans fats; prioritize fiber (oats, fruits, vegetables) and healthy fats (nuts, olive oil).",
                "Aim for 150 minutes/week of moderate activity if medically appropriate.",
            ]
        if name in {"glucose", "blood sugar"} and status == "high":
            return [
                "Prefer low-glycemic carbs, add protein/fiber to meals, and limit sugary drinks/snacks.",
                "Consider a fasting glucose/HbA1c follow-up if this was a fasting test.",
            ]
        if name in {"sodium"} and status == "high":
            return ["Reduce packaged/processed foods and discuss fluid/blood pressure management with your clinician."]
        if name in {"potassium"} and status == "low":
            return ["Include potassium-rich foods (banana, citrus, coconut water) and review medications with your clinician."]
        return []
    
    async def extract_markers(self, markers: List[Dict]) -> List[Dict]:
        """
        Extract and normalize health markers.
        
        Args:
            markers: Raw marker data from AI
            
        Returns:
            Enhanced marker list with normalized names and numeric values
        """
        enhanced_markers = []
        
        for marker in markers:
            # Normalize marker name
            name = marker.get("name", "").lower().strip()
            normalized_name = self.normalize_marker_name(name)
            
            # Extract numeric value
            value_str = marker.get("value", "")
            inferred_range = self._get_reference_range(normalized_name)
            preferred_unit = inferred_range.split()[-1] if inferred_range else None

            # Preserve the unit that appears in the report value string (important for cases like
            # "25 ng/mL (9.67 nmol/L)").
            if normalized_name == "vitamin d":
                # Avoid reading "25" from test names like "Vitamin D 25-OH".
                vd_num, vd_unit = self._extract_vitamin_d_numeric_value(value_str)
                if vd_num is not None:
                    numeric_value, extracted_unit = vd_num, vd_unit
                else:
                    numeric_value, extracted_unit = self._extract_numeric_value(value_str, preferred_unit=None)
            else:
                numeric_value, extracted_unit = self._extract_numeric_value(value_str, preferred_unit=None)
            
            unit = extracted_unit or preferred_unit
            
            # Normalize display value to "number unit" so UI/charting don't accidentally
            # pick up a number from the test name (e.g., "Vitamin D 25-OH").
            if numeric_value is not None:
                formatted_num = self._format_numeric_value(numeric_value)
                normalized_value = f"{formatted_num} {unit}".strip() if unit else str(formatted_num)
            else:
                normalized_value = value_str
            
            # Determine status if not provided
            status = marker.get("status", "normal").lower()
            
            enhanced_marker = {
                "name": normalized_name.title(),
                "value": normalized_value,
                "num": numeric_value,
                "unit": unit,
                "status": status,
                "reference_range": self._get_reference_range(normalized_name)
            }
            
            enhanced_markers.append(enhanced_marker)
        
        return enhanced_markers
    
    def normalize_marker_name(self, name: str) -> str:
        """
        Normalize marker names to standard medical terminology.
        
        Args:
            name: Raw marker name
            
        Returns:
            Normalized marker name
        """
        name_lower = name.lower().strip()
        
        # Check aliases
        if name_lower in self.MARKER_ALIASES:
            return self.MARKER_ALIASES[name_lower]
        
        # Remove common prefixes/suffixes
        name_lower = re.sub(r'\s*\(.*?\)\s*', '', name_lower)  # Remove parentheses
        name_lower = re.sub(r'\s+', ' ', name_lower).strip()  # Normalize whitespace
        
        return name_lower
    
    def validate_marker_ranges(self, markers: List[Dict]) -> List[Dict]:
        """
        Validate markers against reference ranges and specific medical rules.
        """
        for marker in markers:
            name = marker.get("name", "").lower()
            numeric_value = marker.get("num")
            
            if numeric_value is None:
                continue
                
            # Special Medical Rules Engine (HbA1c)
            if name == "hba1c":
                if numeric_value < 5.7:
                    marker["status"] = "normal"
                elif numeric_value < 6.5:
                    marker["status"] = "prediabetes"
                else:
                    marker["status"] = "diabetes"
                marker["reference_range"] = "< 5.7 %"
                continue

            # Special Medical Rules Engine (Vitamin B12)
            if name == "vitamin b12" or name == "b12":
                if numeric_value < 200:
                    marker["status"] = "low" # Deficiency
                elif numeric_value > 900:
                    marker["status"] = "high"
                else:
                    marker["status"] = "normal"
                marker["reference_range"] = "200-900 pg/mL"
                continue
            
            # Check if we have a reference range
            if name in self.REFERENCE_RANGES:
                ref = self.REFERENCE_RANGES[name]

                unit_norm = (marker.get("unit") or "").lower().strip()

                if name == "vitamin d" and unit_norm in {"nmol/l"}:
                    factor = 2.496
                    ref_min = ref["min"] * factor
                    ref_max = ref["max"] * factor
                    reference_unit = "nmol/L"
                else:
                    ref_min = ref["min"]
                    ref_max = ref["max"]
                    reference_unit = ref["unit"]

                if numeric_value < ref_min:
                    marker["status"] = "deficiency" if name == "vitamin d" else "low"
                elif numeric_value > ref_max:
                    marker["status"] = "high"
                else:
                    marker["status"] = "normal"
                
                marker["reference_range"] = f"{ref_min}-{ref_max} {reference_unit}"
        
        return markers
    
    def calculate_health_score(self, markers: List[Dict], warnings: List[str]) -> int:
        """
        Calculate health score (0-100).
        
        Args:
            markers: List of health markers
            warnings: List of warnings
            
        Returns:
            Health score between 0 and 100
        """
        # Start with perfect score
        score = 100
        
        # Deduct points for abnormal markers
        abnormal_markers = [m for m in markers if m.get("status", "normal") != "normal"]
        score -= len(abnormal_markers) * 10
        
        # Deduct points for warnings
        score -= len(warnings) * 5
        
        # Ensure score is within bounds
        return max(15, min(100, score))
    
    def extract_date(self, text: str) -> Optional[str]:
        """
        Extract date from report text.
        
        Args:
            text: Report text
            
        Returns:
            Extracted date string or None
        """
        # Common date patterns
        patterns = [
            r'\d{1,2}[/-]\d{1,2}[/-]\d{2,4}',  # MM/DD/YYYY or DD-MM-YYYY
            r'\d{4}[/-]\d{1,2}[/-]\d{1,2}',    # YYYY-MM-DD
            r'(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4}',  # Month DD, YYYY
        ]
        
        for pattern in patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                return match.group(0)
        
        return None
    
    async def call_nvidia_api_with_retry(self, prompt: str, max_retries: int = 3, **kwargs) -> str:
        """
        Call NVIDIA API with exponential backoff retry.
        
        Args:
            prompt: Prompt for the model
            max_retries: Maximum number of retry attempts
            **kwargs: Passed to call_nvidia_api (system_message, temperature, max_tokens, enable_thinking)
            
        Returns:
            Generated text response
            
        Raises:
            HuggingFaceAPIError: If all retries fail
        """
        async def _call():
            return await self.call_nvidia_api(prompt, **kwargs)
        
        try:
            return await retry_with_backoff(_call, max_retries=max_retries)
        except Exception as e:
            raise HuggingFaceAPIError(
                f"Failed to analyze report after {max_retries} attempts",
                status_code=502,
                details={"last_error": str(e)}
            )
    
    async def call_nvidia_api(
        self,
        prompt: str,
        *,
        system_message: Optional[str] = None,
        temperature: float = 0.2,
        max_tokens: int = 1500,
        enable_thinking: bool = False,
        model: str = "meta/llama-3.1-8b-instruct",
    ) -> str:
        """
        Call NVIDIA API with circuit breaker protection.
        
        Args:
            prompt: User message for the model
            system_message: Optional system prompt (two-message chat)
            temperature: Sampling temperature (report scanner default 0.2)
            max_tokens: Max completion tokens (report scanner default 1500)
            enable_thinking: If False, reasoning stream is not appended to output
            model: Model to use for the response
            
        Returns:
            Generated text response
            
        Raises:
            HuggingFaceAPIError: If API call fails
        """
        def _make_request():
            invoke_url = "https://integrate.api.nvidia.com/v1/chat/completions"
            headers = {
                "Authorization": f"Bearer {self.nv_token}",
                "Accept": "text/event-stream"
            }
            final_system_message = system_message.strip() if system_message else ""
            if not enable_thinking:
                strict_note = "\n\nSTRICT RULE: Do NOT output any thinking, reasoning steps, planning notes, or internal deliberation. Output ONLY the final response directly. Never write 'Thinking Process:', numbered steps, or draft sections. Start your reply immediately with the actual answer."
                final_system_message += strict_note
                
            if final_system_message.strip():
                messages = [
                    {"role": "system", "content": final_system_message.strip()},
                    {"role": "user", "content": prompt},
                ]
            else:
                messages = [{"role": "user", "content": prompt}]
            payload = {
                "model": model,
                "messages": messages,
                "max_tokens": max_tokens,
                "temperature": temperature,
                "top_p": 0.95,
                "stream": True,
            }
            
            response = requests.post(invoke_url, headers=headers, json=payload, stream=True, timeout=120)
            
            if response.status_code != 200:
                raise HuggingFaceAPIError(
                    f"NVIDIA API error: {response.text[:300]}",
                    status_code=response.status_code
                )
            
            full_text = ""
            for line in response.iter_lines():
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
                                reasoning_bit = delta.get("reasoning_content", "") or ""
                                if enable_thinking:
                                    full_text += reasoning_bit + text_bit
                                else:
                                    full_text += text_bit
                        except json.JSONDecodeError:
                            pass
                            
            if not full_text:
                raise HuggingFaceAPIError("NVIDIA API returned an empty response.", status_code=502)
                
            return strip_thinking(full_text)
        
        # Use circuit breaker
        return self.circuit_breaker.call(_make_request)
    
    def _build_analysis_prompt(self, text: str) -> str:
        """Build prompt for analysis."""
        return f"""[INST] You are a medical data extraction AI. You will receive text extracted from a patient's medical lab report.

Your task is to:
1. Extract ALL nutritional and health markers present in the text
2. Identify deficiencies, excesses, and warnings
3. Generate targeted dietary suggestions

Output ONLY valid JSON — no explanations, no text before or after the JSON:
{{
  "markers": [
    {{ "name": "Marker Name", "value": "12 ng/mL", "num": 12, "status": "low|normal|high" }}
  ],
  "deficiencies": ["Iron", "Vitamin D"],
  "warnings": ["High Cholesterol"],
  "suggestions": ["Eat spinach daily", "Take Vitamin D supplements", "Reduce oily food"]
}}

Rules for markers[].value:
1. ONLY include the actual numeric lab value and its unit.
2. Do not include numbers that belong to the test name (e.g., in "Vitamin D 25-OH", the "25" is part of the name—not the lab value).

Medical Report Text:
{text}
[/INST]"""
    
    def _parse_json_from_response(self, raw_text: str) -> Dict:
        """Parse JSON from LLM response."""
        match = re.search(r'\{[\s\S]*\}', raw_text)
        if not match:
            return {}
        
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError:
            return {}
    
    def _extract_numeric_value(
        self,
        value_str: str,
        preferred_unit: Optional[str] = None,
    ) -> Tuple[Optional[float], Optional[str]]:
        """
        Extract numeric value + unit from a marker "value" string.

        Important:
        - Some reports include numbers inside the test name (e.g., "Vitamin D 25-OH").
        - Some reports show conversions like "25 ng/mL (9.67 nmol/L)".
          In that case, we prefer the numeric token that matches `preferred_unit`
          (typically the unit used by our reference ranges).
        """
        s = str(value_str or "").strip()
        if not s:
            return None, None

        # Normalize decimal comma.
        s = s.replace(",", ".")
        s_lower = s.lower()

        unit_patterns: List[Tuple[str, str]] = [
            (r"ng\s*\/?\s*m?l", "ng/mL"),
            (r"pg\s*\/?\s*m?l", "pg/mL"),
            (r"nmol\s*\/?\s*l", "nmol/L"),
            (r"mg\s*\/?\s*d?l", "mg/dL"),
            (r"g\s*\/?\s*d?l", "g/dL"),
            (r"(?:µg|ug|mcg)\s*\/?\s*d?l", "µg/dL"),
            (r"(?:mEq|meq)\s*\/?\s*l", "mEq/L"),
            (r"mmol\s*\/?\s*l", "mmol/L"),
        ]

        def detect_unit(text: str) -> Optional[str]:
            for pat, canonical in unit_patterns:
                if re.search(pat, text):
                    return canonical
            return None

        # Build candidates as (number, unit-at-lookahead).
        # Look ahead so we can associate "25" with "ng/mL" and "9.67" with "nmol/L".
        num_iter = list(re.finditer(r"[-+]?\d+(?:\.\d+)?", s_lower))
        if not num_iter:
            return None, detect_unit(s_lower) or preferred_unit

        candidates: List[Tuple[float, Optional[str]]] = []
        for m in num_iter:
            num_txt = m.group(0)
            try:
                num_val = float(num_txt)
            except ValueError:
                continue

            end_pos = m.end()
            lookahead = s_lower[end_pos : end_pos + 40]
            unit_here = detect_unit(lookahead)
            candidates.append((num_val, unit_here))

        # Choose best candidate:
        # 1) If preferred_unit is given, select the *last* numeric token with that unit.
        if preferred_unit:
            chosen = [c for c in candidates if c[1] == preferred_unit]
            if chosen:
                return chosen[-1][0], preferred_unit

        # 2) Otherwise, select the last numeric token that has any unit.
        with_unit = [c for c in candidates if c[1]]
        if with_unit:
            return with_unit[-1][0], with_unit[-1][1]

        # 3) Fallback: choose the last numeric token; use preferred_unit if available.
        last_num = candidates[-1][0]
        return last_num, preferred_unit or detect_unit(s_lower)

    def _extract_vitamin_d_numeric_value(self, value_str: str) -> Tuple[Optional[float], Optional[str]]:
        """
        Special parser for Vitamin D values to ignore the "25-OH" part of test names.
        """
        s = str(value_str or "").strip()
        if not s:
            return None, None

        s = s.replace(",", ".")

        # Typical forms:
        # - "Vitamin D 25-OH: 9.67 ng/mL"
        # - "Vit D (25 OH) = 9.67"
        match = re.search(
            r"(?:vit(?:amin)?\s*d(?:\s*[\(\- ]*25[\-\s]*oh[\)\- ]*)?)\s*[:=\-]?\s*([-+]?\d+(?:\.\d+)?)\s*(ng\/m?l|nmol\/l)?",
            s,
            re.IGNORECASE,
        )
        if match:
            try:
                value = float(match.group(1))
            except ValueError:
                value = None
            unit = match.group(2)
            return value, unit

        # Fallback: remove "25-OH" tokens and then parse remaining numeric value.
        cleaned = re.sub(r"25[\-\s]*oh", " ", s, flags=re.IGNORECASE)
        return self._extract_numeric_value(cleaned, preferred_unit=None)

    def _format_numeric_value(self, numeric_value: float) -> str:
        """Format numeric values for stable display (avoid float artifacts)."""
        if numeric_value is None:
            return ""
        if abs(numeric_value - round(numeric_value)) < 1e-9:
            return str(int(round(numeric_value)))
        return f"{numeric_value:.2f}".rstrip("0").rstrip(".")
    
    def _get_reference_range(self, marker_name: str) -> Optional[str]:
        """Get reference range for a marker."""
        name_lower = marker_name.lower()
        if name_lower in self.REFERENCE_RANGES:
            ref = self.REFERENCE_RANGES[name_lower]
            return f"{ref['min']}-{ref['max']} {ref['unit']}"
        return None
