import asyncio
import os
from dotenv import load_dotenv
from services.analysis_service import AnalysisService

load_dotenv()
NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY")

async def test():
    if not NVIDIA_API_KEY:
        print("Error: NVIDIA_API_KEY is not set in .env")
        return
        
    analysis_service = AnalysisService(NVIDIA_API_KEY)
    
    system_prompt = """You are a professional clinical nutritionist. You output ONLY raw JSON.

ABSOLUTE RULES:
1. Your response must start with { and end with } — nothing else before or after
2. NO markdown, NO code fences, NO backticks, NO explanation, NO thinking
3. NO trailing commas in arrays or objects
4. All property names must use double quotes
5. All number values must be plain numbers (e.g. 1650 not "1650 kcal")
6. Strictly avoid every allergen listed by the user
7. Address every deficiency the user mentioned with specific foods

Required JSON structure (replace placeholder values with real data):
{"summary":"overview here","calories":1650,"protein":120,"carbs":180,"fat":52,"fiber":28,"water":2.5,"deficiency_notes":["how you addressed deficiency 1"],"allergy_notes":["what allergen you avoided"],"days":[{"day":"Monday","emoji":"🥣","total_cal":1650,"meals":[{"type":"Breakfast","name":"Oatmeal with Berries","emoji":"🫐","time":"8:00 AM","cal":350,"protein":12,"carbs":55,"fat":8,"foods":["ingredient 1","ingredient 2","ingredient 3"],"benefit":"health benefit here"},{"type":"Lunch","name":"Lentil Bowl","emoji":"🍲","time":"1:00 PM","cal":420,"protein":24,"carbs":52,"fat":8,"foods":["ingredient 1","ingredient 2"],"benefit":"benefit here"}]}]}"""
    
    user_msg = """Create a complete 7-day meal plan for:
- Goal: Weight Loss
- Dietary preference: Vegetarian
- Allergies to strictly avoid: None
- Nutritional deficiencies to address: None
- Target daily calories: 1500

IMPORTANT: Your ENTIRE response must be only a JSON object. Start with { and end with }. No other text."""

    print("Generating...")
    try:
        raw = await analysis_service.call_nvidia_api_with_retry(
            user_msg,
            system_message=system_prompt,
            temperature=0.2,
            max_tokens=4000,
            enable_thinking=False,
        )
        print("=== RAW AI RESPONSE ===")
        print(raw[:2000])
        print("=== END ===")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(test())
