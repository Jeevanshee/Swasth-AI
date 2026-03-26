import { useState } from "react";
import axios from "axios";
import './DietPlanner.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const SYSTEM_PROMPT = `You are a professional clinical nutritionist. You output ONLY raw JSON.

ABSOLUTE RULES:
1. Your response must start with { and end with } — nothing else before or after
2. NO markdown, NO code fences, NO backticks, NO explanation, NO thinking
3. NO trailing commas in arrays or objects
4. All property names must use double quotes
5. All number values must be plain numbers (e.g. 1650 not "1650 kcal")
6. Strictly avoid every allergen listed by the user
7. Address every deficiency the user mentioned with specific foods

Required JSON structure (replace placeholder values with real data):
{"summary":"overview here","calories":1650,"protein":120,"carbs":180,"fat":52,"fiber":28,"water":2.5,"deficiency_notes":["how you addressed deficiency 1"],"allergy_notes":["what allergen you avoided"],"days":[{"day":"Monday","emoji":"🥣","total_cal":1650,"meals":[{"type":"Breakfast","name":"Oatmeal with Berries","emoji":"🫐","time":"8:00 AM","cal":350,"protein":12,"carbs":55,"fat":8,"foods":["ingredient 1","ingredient 2","ingredient 3"],"benefit":"health benefit here"},{"type":"Lunch","name":"Lentil Bowl","emoji":"🍲","time":"1:00 PM","cal":420,"protein":24,"carbs":52,"fat":8,"foods":["ingredient 1","ingredient 2"],"benefit":"benefit here"},{"type":"Snack","name":"Yogurt","emoji":"🥛","time":"4:00 PM","cal":200,"protein":16,"carbs":14,"fat":9,"foods":["ingredient 1"],"benefit":"benefit here"},{"type":"Dinner","name":"Quinoa Bowl","emoji":"🥗","time":"7:30 PM","cal":480,"protein":18,"carbs":62,"fat":14,"foods":["ingredient 1","ingredient 2"],"benefit":"benefit here"}]},{"day":"Tuesday","emoji":"🥤","total_cal":1620,"meals":[{"type":"Breakfast","name":"Smoothie","emoji":"🥤","time":"8:00 AM","cal":320,"protein":22,"carbs":42,"fat":8,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Lunch","name":"Curry","emoji":"🍛","time":"1:00 PM","cal":480,"protein":22,"carbs":72,"fat":10,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Snack","name":"Hummus","emoji":"🥕","time":"4:30 PM","cal":170,"protein":7,"carbs":20,"fat":7,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Dinner","name":"Stir Fry","emoji":"🍜","time":"7:30 PM","cal":490,"protein":28,"carbs":58,"fat":14,"foods":["ingredient 1"],"benefit":"benefit"}]},{"day":"Wednesday","emoji":"🍮","total_cal":1680,"meals":[{"type":"Breakfast","name":"Chia Pudding","emoji":"🥭","time":"8:00 AM","cal":340,"protein":10,"carbs":50,"fat":12,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Lunch","name":"Burrito Bowl","emoji":"🫘","time":"1:00 PM","cal":460,"protein":22,"carbs":64,"fat":10,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Snack","name":"Apple","emoji":"🍎","time":"4:30 PM","cal":200,"protein":5,"carbs":26,"fat":10,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Dinner","name":"Falafel","emoji":"🧆","time":"7:30 PM","cal":500,"protein":20,"carbs":60,"fat":16,"foods":["ingredient 1"],"benefit":"benefit"}]},{"day":"Thursday","emoji":"🍳","total_cal":1640,"meals":[{"type":"Breakfast","name":"Eggs","emoji":"🍳","time":"8:00 AM","cal":310,"protein":22,"carbs":18,"fat":14,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Lunch","name":"Soup","emoji":"🍵","time":"1:00 PM","cal":420,"protein":20,"carbs":58,"fat":8,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Snack","name":"Cottage Cheese","emoji":"🍓","time":"4:30 PM","cal":180,"protein":16,"carbs":16,"fat":3,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Dinner","name":"Curry","emoji":"🧀","time":"7:30 PM","cal":520,"protein":28,"carbs":48,"fat":18,"foods":["ingredient 1"],"benefit":"benefit"}]},{"day":"Friday","emoji":"🥑","total_cal":1660,"meals":[{"type":"Breakfast","name":"Avocado Toast","emoji":"🥑","time":"8:00 AM","cal":370,"protein":17,"carbs":32,"fat":20,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Lunch","name":"Salad","emoji":"🍅","time":"1:00 PM","cal":420,"protein":20,"carbs":44,"fat":16,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Snack","name":"Seeds","emoji":"🍫","time":"4:30 PM","cal":190,"protein":5,"carbs":18,"fat":12,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Dinner","name":"Pasta","emoji":"🍝","time":"7:30 PM","cal":490,"protein":18,"carbs":68,"fat":12,"foods":["ingredient 1"],"benefit":"benefit"}]},{"day":"Saturday","emoji":"🥞","total_cal":1700,"meals":[{"type":"Breakfast","name":"Pancakes","emoji":"🥞","time":"9:00 AM","cal":420,"protein":16,"carbs":64,"fat":10,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Lunch","name":"Buddha Bowl","emoji":"🌈","time":"1:30 PM","cal":480,"protein":22,"carbs":56,"fat":16,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Snack","name":"Edamame","emoji":"🫘","time":"4:30 PM","cal":155,"protein":13,"carbs":10,"fat":5,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Dinner","name":"Shepherd Pie","emoji":"🍄","time":"7:30 PM","cal":520,"protein":24,"carbs":62,"fat":14,"foods":["ingredient 1"],"benefit":"benefit"}]},{"day":"Sunday","emoji":"🫐","total_cal":1620,"meals":[{"type":"Breakfast","name":"Smoothie Bowl","emoji":"🫐","time":"9:00 AM","cal":370,"protein":13,"carbs":56,"fat":12,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Lunch","name":"Frittata","emoji":"🍳","time":"1:30 PM","cal":420,"protein":28,"carbs":24,"fat":20,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Snack","name":"Rice Cakes","emoji":"🫙","time":"4:30 PM","cal":185,"protein":7,"carbs":22,"fat":8,"foods":["ingredient 1"],"benefit":"benefit"},{"type":"Dinner","name":"Salmon","emoji":"🐟","time":"7:00 PM","cal":510,"protein":44,"carbs":28,"fat":18,"foods":["ingredient 1"],"benefit":"benefit"}]}],"tips":[{"icon":"💧","title":"Hydration","text":"Drink 2.5L water daily"},{"icon":"⏰","title":"Meal Timing","text":"Eat every 3-4 hours"},{"icon":"🌙","title":"Evening","text":"Stop eating 2-3 hours before bed"},{"icon":"🏃","title":"Exercise","text":"Eat carbs around workout time"}]}`;

const FALLBACK = {
  summary: "A balanced 7-day vegetarian meal plan for weight loss, rich in iron and vitamin D.",
  calories: 1650, protein: 120, carbs: 180, fat: 52, fiber: 28, water: 2.5,
  deficiency_notes: ["Iron-rich spinach, lentils and seeds included daily", "Vitamin D from fortified milk and mushrooms"],
  allergy_notes: ["All gluten-free grains used — oats, quinoa, rice only"],
  days: [
    {
      day: "Monday", emoji: "🥣", total_cal: 1650,
      meals: [
        { type: "Breakfast", name: "Oatmeal with Berries", emoji: "🫐", time: "8:00 AM", cal: 350, protein: 12, carbs: 55, fat: 8, foods: ["½ cup rolled oats", "1 cup almond milk", "½ cup blueberries", "1 tbsp chia seeds"], benefit: "Iron from oats, antioxidants from berries, omega-3 from chia" },
        { type: "Lunch", name: "Lentil & Spinach Bowl", emoji: "🍲", time: "1:00 PM", cal: 420, protein: 24, carbs: 52, fat: 8, foods: ["1 cup cooked lentils", "2 cups spinach", "Cherry tomatoes", "Lemon dressing"], benefit: "High iron and folate, vitamin C helps iron absorption" },
        { type: "Snack", name: "Greek Yogurt & Almonds", emoji: "🥛", time: "4:00 PM", cal: 200, protein: 16, carbs: 14, fat: 9, foods: ["1 cup Greek yogurt", "15 almonds", "1 tsp honey"], benefit: "Calcium, protein, healthy fats for satiety" },
        { type: "Dinner", name: "Quinoa & Roasted Veggies", emoji: "🥗", time: "7:30 PM", cal: 480, protein: 18, carbs: 62, fat: 14, foods: ["¾ cup quinoa", "Roasted bell peppers", "Zucchini & mushrooms", "Tahini drizzle"], benefit: "Complete plant protein, vitamin D from mushrooms" },
      ]
    },
    {
      day: "Tuesday", emoji: "🥤", total_cal: 1620,
      meals: [
        { type: "Breakfast", name: "Green Protein Smoothie", emoji: "🥤", time: "8:00 AM", cal: 320, protein: 22, carbs: 42, fat: 8, foods: ["1 banana", "1 cup spinach", "1 tbsp peanut butter", "1 cup fortified soy milk"], benefit: "Iron from spinach, vitamin D from fortified milk" },
        { type: "Lunch", name: "Chickpea Curry & Rice", emoji: "🍛", time: "1:00 PM", cal: 480, protein: 22, carbs: 72, fat: 10, foods: ["1 cup chickpeas", "Light coconut milk", "Turmeric & cumin", "½ cup brown rice"], benefit: "Plant protein, iron, anti-inflammatory turmeric" },
        { type: "Snack", name: "Hummus & Veggie Sticks", emoji: "🥕", time: "4:30 PM", cal: 170, protein: 7, carbs: 20, fat: 7, foods: ["4 tbsp hummus", "Carrot sticks", "Cucumber slices"], benefit: "Chickpea protein and fiber, beta-carotene" },
        { type: "Dinner", name: "Tofu Stir-Fry & Noodles", emoji: "🍜", time: "7:30 PM", cal: 490, protein: 28, carbs: 58, fat: 14, foods: ["150g firm tofu", "Rice noodles", "Broccoli & bok choy", "Ginger-tamari sauce"], benefit: "Complete soy protein, calcium-set tofu for bones" },
      ]
    },
    {
      day: "Wednesday", emoji: "🍮", total_cal: 1680,
      meals: [
        { type: "Breakfast", name: "Chia Pudding & Mango", emoji: "🥭", time: "8:00 AM", cal: 340, protein: 10, carbs: 50, fat: 12, foods: ["3 tbsp chia seeds", "1 cup coconut milk", "½ cup mango", "1 tsp vanilla"], benefit: "Omega-3 from chia, vitamin C and folate from mango" },
        { type: "Lunch", name: "Black Bean Burrito Bowl", emoji: "🫘", time: "1:00 PM", cal: 460, protein: 22, carbs: 64, fat: 10, foods: ["1 cup black beans", "½ cup brown rice", "Salsa & avocado", "Shredded lettuce"], benefit: "Iron and fiber from beans, healthy fats from avocado" },
        { type: "Snack", name: "Apple & Almond Butter", emoji: "🍎", time: "4:30 PM", cal: 200, protein: 5, carbs: 26, fat: 10, foods: ["1 medium apple", "2 tbsp almond butter"], benefit: "Natural sugar with healthy fats to slow absorption" },
        { type: "Dinner", name: "Baked Falafel & Tabbouleh", emoji: "🧆", time: "7:30 PM", cal: 500, protein: 20, carbs: 60, fat: 16, foods: ["6 baked falafel", "Quinoa tabbouleh", "Cucumber & tomato", "Tahini sauce"], benefit: "Plant protein, iron, vitamin C for absorption" },
      ]
    },
    {
      day: "Thursday", emoji: "🍳", total_cal: 1640,
      meals: [
        { type: "Breakfast", name: "Veggie Scrambled Eggs", emoji: "🍳", time: "8:00 AM", cal: 310, protein: 22, carbs: 18, fat: 14, foods: ["3 whole eggs", "Spinach & mushrooms", "1 slice whole grain toast", "1 tsp olive oil"], benefit: "B12 and iron from eggs, vitamin D from mushrooms" },
        { type: "Lunch", name: "Lentil Soup & Bread", emoji: "🍵", time: "1:00 PM", cal: 420, protein: 20, carbs: 58, fat: 8, foods: ["1 cup red lentils", "Carrots, celery, onion", "Cumin & coriander", "1 wholegrain roll"], benefit: "High iron, folate, slow-release energy" },
        { type: "Snack", name: "Cottage Cheese & Berries", emoji: "🍓", time: "4:30 PM", cal: 180, protein: 16, carbs: 16, fat: 3, foods: ["½ cup cottage cheese", "½ cup strawberries", "1 tsp honey"], benefit: "Casein protein, calcium, vitamin C" },
        { type: "Dinner", name: "Paneer & Vegetable Curry", emoji: "🧀", time: "7:30 PM", cal: 520, protein: 28, carbs: 48, fat: 18, foods: ["120g paneer", "Spinach & tomatoes", "Light cream & spices", "½ cup basmati rice"], benefit: "Calcium and protein from paneer, iron from spinach" },
      ]
    },
    {
      day: "Friday", emoji: "🥑", total_cal: 1660,
      meals: [
        { type: "Breakfast", name: "Avocado Toast & Poached Egg", emoji: "🥑", time: "8:00 AM", cal: 370, protein: 17, carbs: 32, fat: 20, foods: ["2 slices sourdough", "1 avocado", "2 poached eggs", "Red pepper flakes"], benefit: "Healthy fats, choline, iron from egg yolk" },
        { type: "Lunch", name: "Caprese & Quinoa Salad", emoji: "🍅", time: "1:00 PM", cal: 420, protein: 20, carbs: 44, fat: 16, foods: ["¾ cup quinoa", "Fresh mozzarella", "Tomatoes & basil", "Balsamic drizzle"], benefit: "Calcium, complete protein, lycopene antioxidants" },
        { type: "Snack", name: "Mixed Seeds & Dark Chocolate", emoji: "🍫", time: "4:30 PM", cal: 190, protein: 5, carbs: 18, fat: 12, foods: ["1 tbsp pumpkin seeds", "1 tbsp sunflower seeds", "20g dark chocolate 70%+"], benefit: "Iron and magnesium from seeds, antioxidants from chocolate" },
        { type: "Dinner", name: "Veggie Pasta Primavera", emoji: "🍝", time: "7:30 PM", cal: 490, protein: 18, carbs: 68, fat: 12, foods: ["80g whole wheat pasta", "Zucchini & cherry tomatoes", "Bell peppers & garlic", "Olive oil & fresh basil"], benefit: "Complex carbs, lycopene, fiber for gut health" },
      ]
    },
    {
      day: "Saturday", emoji: "🥞", total_cal: 1700,
      meals: [
        { type: "Breakfast", name: "Banana Oat Pancakes", emoji: "🥞", time: "9:00 AM", cal: 420, protein: 16, carbs: 64, fat: 10, foods: ["2 bananas", "1 cup oats", "2 eggs", "Cinnamon & honey"], benefit: "Potassium, slow-release energy, iron from oats" },
        { type: "Lunch", name: "Buddha Bowl", emoji: "🌈", time: "1:30 PM", cal: 480, protein: 22, carbs: 56, fat: 16, foods: ["½ cup falafel", "Roasted sweet potato", "Beet & red cabbage", "Tahini dressing"], benefit: "Plant diversity, iron, folate, fiber powerhouse" },
        { type: "Snack", name: "Edamame with Sea Salt", emoji: "🫘", time: "4:30 PM", cal: 155, protein: 13, carbs: 10, fat: 5, foods: ["1 cup edamame", "Sea salt & sesame"], benefit: "Complete plant protein, folate, iron" },
        { type: "Dinner", name: "Mushroom & Lentil Shepherd's Pie", emoji: "🍄", time: "7:30 PM", cal: 520, protein: 24, carbs: 62, fat: 14, foods: ["1 cup lentils", "Mixed mushrooms", "Mashed potato topping", "Thyme & rosemary"], benefit: "Vitamin D from mushrooms, iron from lentils" },
      ]
    },
    {
      day: "Sunday", emoji: "🫐", total_cal: 1620,
      meals: [
        { type: "Breakfast", name: "Acai Smoothie Bowl", emoji: "🫐", time: "9:00 AM", cal: 370, protein: 13, carbs: 56, fat: 12, foods: ["1 acai packet", "½ banana", "Granola & coconut flakes", "Fresh kiwi & berries"], benefit: "Antioxidants, vitamin C, natural iron boost" },
        { type: "Lunch", name: "Egg & Veggie Frittata", emoji: "🍳", time: "1:30 PM", cal: 420, protein: 28, carbs: 24, fat: 20, foods: ["4 eggs", "Spinach, onion & pepper", "Feta cheese", "Cherry tomatoes"], benefit: "B12, iron, calcium — nutrient-dense and filling" },
        { type: "Snack", name: "Rice Cakes & Nut Butter", emoji: "🫙", time: "4:30 PM", cal: 185, protein: 7, carbs: 22, fat: 8, foods: ["3 rice cakes", "2 tbsp almond butter", "Banana slices"], benefit: "Light carbs, vitamin E, easy to digest" },
        { type: "Dinner", name: "Lemon Herb Baked Salmon", emoji: "🐟", time: "7:00 PM", cal: 510, protein: 44, carbs: 28, fat: 18, foods: ["180g salmon fillet", "Roasted asparagus", "½ cup couscous", "Lemon & dill"], benefit: "Omega-3, vitamin D, complete protein — weekly treat" },
      ]
    },
  ],
  tips: [
    { icon: "💧", title: "Hydration First", text: "Drink 500ml of water before each meal to improve satiety and digestion." },
    { icon: "⏰", title: "Meal Timing", text: "Eat every 3-4 hours to stabilize blood sugar and prevent energy crashes." },
    { icon: "🌙", title: "Evening Routine", text: "Stop eating 2-3 hours before bed to optimize sleep quality." },
    { icon: "🏃", title: "Exercise Sync", text: "Place your largest carb meal within 2 hours post-workout for best results." },
    { icon: "🧘", title: "Mindful Eating", text: "Eat slowly without screens — it takes 20 minutes for satiety signals to reach your brain." },
    { icon: "🛒", title: "Meal Prep", text: "Prep Sunday evening for Mon–Wed. Prep again Wednesday for Thu–Sat." },
  ]
};

const MacroPie = ({ protein, carbs, fat }) => {
  const total = protein * 4 + carbs * 4 + fat * 9;
  const segs = [
    { label: "Protein", v: protein, cal: protein * 4, color: "#10b981" },
    { label: "Carbs", v: carbs, cal: carbs * 4, color: "#f59e0b" },
    { label: "Fat", v: fat, cal: fat * 9, color: "#3b82f6" },
  ];
  const r = 40, cx = 60, cy = 60, circ = 2 * Math.PI * r;
  let cum = 0;
  const arcs = segs.map(s => {
    const pct = s.cal / total;
    const arc = { ...s, pct: pct * 100, rotation: cum * 360 - 90 };
    cum += pct;
    return arc;
  });
  return (
    <div className="macro-wrap">
      <svg viewBox="0 0 120 120" className="macro-donut">
        {arcs.map((a, i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={a.color} strokeWidth="18"
            strokeDasharray={`${(a.pct / 100) * circ} ${circ}`}
            transform={`rotate(${a.rotation} ${cx} ${cy})`} />
        ))}
        <circle cx={cx} cy={cy} r="29" fill="rgba(10,15,28,.95)" />
        <text x={cx} y={cy - 4} textAnchor="middle" fill="white" fontSize="9" fontWeight="800">MACRO</text>
        <text x={cx} y={cy + 9} textAnchor="middle" fill="#64748b" fontSize="8">SPLIT</text>
      </svg>
      <div className="macro-legend">
        {arcs.map(a => (
          <div key={a.label} className="leg-item">
            <span className="leg-dot" style={{ background: a.color }} />
            <span className="leg-lbl">{a.label}</span>
            <span className="leg-val">{a.v}g</span>
            <span className="leg-pct" style={{ color: a.color }}>{Math.round(a.pct)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const CalRing = ({ calories, goal }) => {
  const max = goal === "gain" ? 3500 : goal === "maintain" ? 2600 : 2200;
  const pct = Math.min((calories / max) * 100, 100);
  const r = 52, circ = 2 * Math.PI * r;
  const color = goal === "gain" ? "#f59e0b" : goal === "maintain" ? "#10b981" : "#3b82f6";
  return (
    <div className="cal-ring-wrap">
      <svg viewBox="0 0 120 120" className="cal-ring-svg">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,.05)" strokeWidth="10" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="10"
          strokeDasharray={circ} strokeDashoffset={circ - (pct / 100) * circ}
          strokeLinecap="round" transform="rotate(-90 60 60)"
          style={{ transition: "stroke-dashoffset 1.4s cubic-bezier(.4,0,.2,1)" }} />
        <text x="60" y="54" textAnchor="middle" fill="white" fontSize="14" fontWeight="800">{calories.toLocaleString()}</text>
        <text x="60" y="68" textAnchor="middle" fill="#64748b" fontSize="9">kcal / day</text>
      </svg>
      <div className="cal-ring-lbl" style={{ color }}>Daily Calorie Goal</div>
    </div>
  );
};

const MEAL_COLORS = ["#f59e0b", "#10b981", "#8b5cf6", "#3b82f6", "#ef4444"];
const MealCard = ({ meal, idx }) => {
  const [open, setOpen] = useState(false);
  const color = MEAL_COLORS[idx % MEAL_COLORS.length];
  return (
    <div className={`meal-card${open ? " open" : ""}`} style={{ "--mc": color, animationDelay: `${idx * 0.08}s` }}
      onClick={() => setOpen(o => !o)}>
      <div className="mc-top">
        <div className="mc-emoji-box">{meal.emoji}</div>
        <div className="mc-info">
          <div className="mc-type-lbl" style={{ color }}>{meal.type}</div>
          <div className="mc-meal-name">{meal.name}</div>
          <div className="mc-time">⏰ {meal.time}</div>
        </div>
        <div className="mc-cal-box">
          <span className="mc-cal-n">{meal.cal}</span>
          <span className="mc-cal-u">kcal</span>
        </div>
      </div>
      <div className="mc-macros">
        <div className="mc-macro"><b style={{ color: "#10b981" }}>P</b> {meal.protein}g</div>
        <div className="mc-macro"><b style={{ color: "#f59e0b" }}>C</b> {meal.carbs}g</div>
        <div className="mc-macro"><b style={{ color: "#3b82f6" }}>F</b> {meal.fat}g</div>
      </div>
      {open && (
        <div className="mc-expanded">
          {meal.benefit && <div className="mc-benefit">✨ {meal.benefit}</div>}
          <div className="mc-foods-title">🛒 Ingredients</div>
          <ul className="mc-food-list">{meal.foods.map((f, i) => <li key={i}>{f}</li>)}</ul>
        </div>
      )}
      <div className="mc-hint">{open ? "▲ Collapse" : "▼ View ingredients & benefits"}</div>
    </div>
  );
};

const PlanDisplay = ({ plan, goal }) => {
  const [activeDay, setActiveDay] = useState(0);
  const [showAllTips, setShowAllTips] = useState(false);
  const goalColors = { loss: "#3b82f6", gain: "#f59e0b", maintain: "#10b981" };
  const goalLabels = { loss: "Weight Loss", gain: "Muscle Gain", maintain: "Maintenance" };
  const color = goalColors[goal] || "#10b981";
  const day = plan.days[activeDay];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.75rem" }} className="fade-in">

      <div className="plan-head glass">
        <div>
          <div className="plan-badge" style={{ background: color + "22", color, border: `1px solid ${color}44` }}>
            ✨ AI Generated · {goalLabels[goal]}
          </div>
          <div className="plan-title">Your 7-Day Diet Plan</div>
          <p className="plan-summary">{plan.summary}</p>
        </div>
        <div className="plan-quick-stats">
          <div className="pqs-item"><span className="pqs-val" style={{ color }}>{plan.calories}</span><span className="pqs-lbl">kcal/day</span></div>
          <div className="pqs-div" />
          <div className="pqs-item"><span className="pqs-val" style={{ color: "#10b981" }}>{plan.protein}g</span><span className="pqs-lbl">protein</span></div>
          <div className="pqs-div" />
          <div className="pqs-item"><span className="pqs-val" style={{ color: "#3b82f6" }}>{plan.water}L</span><span className="pqs-lbl">water</span></div>
        </div>
      </div>

      {(plan.deficiency_notes?.length > 0 || plan.allergy_notes?.length > 0) && (
        <div className="notes-row">
          {plan.deficiency_notes?.length > 0 && (
            <div className="note-card note-green">
              <div className="note-head">✅ Deficiencies Addressed</div>
              {plan.deficiency_notes.map((n, i) => <p key={i}>{n}</p>)}
            </div>
          )}
          {plan.allergy_notes?.length > 0 && (
            <div className="note-card note-orange">
              <div className="note-head">⚠️ Allergies Avoided</div>
              {plan.allergy_notes.map((n, i) => <p key={i}>{n}</p>)}
            </div>
          )}
        </div>
      )}

      <div className="stats-row">
        {[
          { icon: "🔥", val: plan.calories.toLocaleString(), lbl: "Daily Calories", color: "#ef4444", bg: "rgba(239,68,68,.12)" },
          { icon: "⚡", val: `${plan.protein}g`, lbl: "Protein", color: "#10b981", bg: "rgba(16,185,129,.12)" },
          { icon: "🌾", val: `${plan.carbs}g`, lbl: "Carbohydrates", color: "#f59e0b", bg: "rgba(245,158,11,.12)" },
          { icon: "💧", val: `${plan.fat}g`, lbl: "Healthy Fats", color: "#3b82f6", bg: "rgba(59,130,246,.12)" },
        ].map((s, i) => (
          <div key={i} className="stat-card" style={{ animationDelay: `${i * 0.1}s` }}>
            <div className="stat-ico" style={{ background: s.bg }}>{s.icon}</div>
            <div>
              <div className="stat-num" style={{ color: s.color }}>{s.val}</div>
              <div className="stat-lbl">{s.lbl}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="nut-overview">
        <div className="nut-card glass">
          <h3>📊 Daily Calorie Goal</h3>
          <CalRing calories={plan.calories} goal={goal} />
          <div className="cal-breakdown">
            {day.meals.map((m, i) => (
              <div key={i} className="cal-row">
                <span className="cal-emoji">{m.emoji}</span>
                <span className="cal-lbl">{m.type}</span>
                <div className="cal-bar-track">
                  <div className="cal-bar-fill" style={{ width: `${(m.cal / plan.calories) * 100}%`, background: MEAL_COLORS[i] }} />
                </div>
                <span className="cal-num">{m.cal} kcal</span>
              </div>
            ))}
          </div>
        </div>
        <div className="nut-card glass">
          <h3>🥦 Macronutrient Breakdown</h3>
          <MacroPie protein={plan.protein} carbs={plan.carbs} fat={plan.fat} />
          <div className="mbar-rows">
            {[
              { icon: "💪", lbl: "Protein", v: plan.protein, max: 250, color: "#10b981" },
              { icon: "⚡", lbl: "Carbs", v: plan.carbs, max: 400, color: "#f59e0b" },
              { icon: "🫧", lbl: "Fat", v: plan.fat, max: 120, color: "#3b82f6" },
              { icon: "🌿", lbl: "Fiber", v: plan.fiber || 25, max: 40, color: "#8b5cf6" },
            ].map(m => (
              <div key={m.lbl} className="mbar-row">
                <span className="mbar-icon">{m.icon}</span>
                <span className="mbar-lbl">{m.lbl}</span>
                <div className="mbar-track"><div className="mbar-fill" style={{ width: `${Math.min(100, (m.v / m.max) * 100)}%`, background: m.color }} /></div>
                <span className="mbar-val">{m.v}g</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="meals-sec">
        <div className="meals-sec-head">
          <h3>🍽️ Daily Meal Plans</h3>
          <span className="meals-count">7 days · {plan.days.length * 4} meals</span>
        </div>
        <div className="day-nav">
          {plan.days.map((d, i) => (
            <button key={d.day} className={`day-nav-btn${activeDay === i ? " active-day" : ""}`} onClick={() => setActiveDay(i)}>
              <span className="day-emoji-btn">{d.emoji}</span>
              <span className="day-lbl-btn">{d.day.slice(0, 3)}</span>
              <span className="day-cal-btn">{d.total_cal}</span>
            </button>
          ))}
        </div>
        <div className="day-bar">
          <span className="day-bar-emoji">{day.emoji}</span>
          <span className="day-bar-name">{day.day}</span>
          <span className="day-bar-cal">{day.total_cal} kcal total</span>
        </div>
        <div className="meals-grid">
          {day.meals.map((m, i) => <MealCard key={i} meal={m} idx={i} />)}
        </div>
      </div>

      <div className="tips-sec glass">
        <div className="tips-head">
          <h3>💡 AI Nutrition Tips</h3>
          <button className="tips-toggle" onClick={() => setShowAllTips(v => !v)}>
            {showAllTips ? "Show less" : "Show all"}
          </button>
        </div>
        <div className="tips-grid">
          {(showAllTips ? plan.tips : plan.tips.slice(0, 4)).map((t, i) => (
            <div key={i} className="tip-card" style={{ animationDelay: `${i * 0.07}s` }}>
              <div className="tip-icon">{t.icon}</div>
              <div><div className="tip-title">{t.title}</div><div className="tip-text">{t.text}</div></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default function DietPlanner() {
  const [goal, setGoal] = useState("loss");
  const [dietType, setDietType] = useState("Vegetarian");
  const [allergies, setAllergies] = useState([]);
  const [deficiencies, setDeficiencies] = useState([]);
  const [calories, setCalories] = useState("");
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadMsg, setLoadMsg] = useState("");
  const [error, setError] = useState("");

  const goalColors = { loss: "#3b82f6", gain: "#f59e0b", maintain: "#10b981" };
  const toggle = (list, setList, item) =>
    setList(p => p.includes(item) ? p.filter(x => x !== item) : [...p, item]);

  /* ── robust JSON extractor ── */
  const extractJSON = (raw) => {
    if (!raw) return null;
    console.log("=== RAW from backend ===", raw.slice(0, 300));

    // Step 1 — strip thinking tags, markdown fences
    let text = raw
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/<\|.*?\|>/g, "")
      .replace(/```json\s*/gi, "")
      .replace(/```\s*/g, "")
      .trim();

    // Step 2 — try direct parse first (works when backend returns clean JSON)
    try { return JSON.parse(text); } catch (_) {}

    // Step 3 — extract first {...} block (handles extra text before/after)
    const braceStart = text.indexOf("{");
    const braceEnd   = text.lastIndexOf("}");
    if (braceStart !== -1 && braceEnd > braceStart) {
      const jsonSlice = text.slice(braceStart, braceEnd + 1);
      try { return JSON.parse(jsonSlice); } catch (_) {}

      // Step 4 — only fix trailing commas (safe), do NOT modify keys/values
      const fixed = jsonSlice.replace(/,\s*([\]}])/g, "$1");
      try { return JSON.parse(fixed); } catch (_) {}
    }

    return null;
  };

  const handleGenerate = async () => {
    setLoading(true); setError(""); setPlan(null);
    const msgs = [
      "Analyzing your nutritional profile…",
      "Building your 7-day meal schedule…",
      "Optimizing macros for your goal…",
      "Finalizing AI recommendations…",
    ];
    msgs.forEach((m, i) => setTimeout(() => setLoadMsg(m), i * 1100));

    const userMsg = `Create a complete 7-day meal plan for:
- Goal: ${goal === "loss" ? "Weight Loss" : goal === "gain" ? "Muscle Gain" : "Weight Maintenance"}
- Dietary preference: ${dietType}
- Allergies to strictly avoid: ${allergies.length ? allergies.join(", ") : "None"}
- Nutritional deficiencies to address: ${deficiencies.length ? deficiencies.join(", ") : "None"}
- Target daily calories: ${calories || "Calculate based on goal"}

IMPORTANT: Your ENTIRE response must be only a JSON object. Start with { and end with }. No other text.`;

    try {
      const res = await fetch(`${API_BASE}/api/diet/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_prompt: SYSTEM_PROMPT,
          user_message: userMsg,
          temperature: 0.2,       // lower = more consistent JSON output
          max_tokens: 4096,
          enable_thinking: false,
          response_format: "json_object", // works on some NVIDIA endpoints
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Server error ${res.status}`);
      }

      const data = await res.json();

      // Try all possible response field names
      const raw = data.result ?? data.summary ?? data.content ??
                  data.choices?.[0]?.message?.content ??
                  data.output ?? "";

      const parsed = extractJSON(raw);

      if (!parsed) {
        console.error("Raw AI response:", raw.slice(0, 500));
        setError("AI returned invalid JSON — showing sample plan. Check console for raw output.");
        setPlan(FALLBACK);
        return;
      }

      if (!parsed.days || !Array.isArray(parsed.days) || parsed.days.length === 0) {
        setError("AI plan was incomplete — showing sample plan instead.");
        setPlan(FALLBACK);
        return;
      }

      setPlan(parsed);

      // Save to database
      const token = localStorage.getItem('token');
      if (token) {
        try {
          await axios.post('http://localhost:8000/api/diet_plans', {
            goal: goal,
            dietary_type: dietType,
            allergies: allergies.join(", "),
            deficiencies: deficiencies.join(", "),
            calories_target: calories || "AI determined",
            plan_content: JSON.stringify(parsed)
          }, {
            headers: { Authorization: `Bearer ${token}` }
          });
        } catch (dbErr) {
          console.error("Failed to save diet plan", dbErr);
        }
      }

    } catch (err) {
      console.error("Diet plan error:", err);
      const msg = err.message || "";
      if (msg.includes("fetch") || msg.includes("Failed to fetch") || msg.includes("NetworkError")) {
        setError("Backend not reachable. Run: cd backend && uvicorn main:app --reload --port 8000");
      } else {
        setError(msg || "Something went wrong — showing sample plan.");
      }
      setPlan(FALLBACK);
    } finally {
      setLoading(false); setLoadMsg("");
    }
  };

  return (
    <div className="dp fade-in">

      <div className="dp-head">
        <div className="dp-head-left">
          <div className="dp-head-icon">🥗</div>
          <div>
            <h1>Smart Diet Planner</h1>
            <p>AI-powered 7-day meal plans tailored to your deficiencies &amp; goals</p>
          </div>
        </div>
        <div className="dp-badges">
          <span className="badge">🤖 NVIDIA AI</span>
          <span className="badge">📅 7-Day Plan</span>
          <span className="badge">🎯 Personalized</span>
        </div>
      </div>

      <div className="ctrl glass">
        <div className="ctrl-grid">

          <div className="ctrl-block">
            <h3>🎯 Primary Goal</h3>
            <div className="btn-group">
              {[["loss", "⚡ Weight Loss"], ["gain", "💪 Muscle Gain"], ["maintain", "⚖️ Maintain"]].map(([g, lbl]) => (
                <button key={g} className={`sel-btn${goal === g ? " on" : ""}`}
                  style={goal === g ? { background: goalColors[g], borderColor: goalColors[g] } : {}}
                  onClick={() => setGoal(g)}>{lbl}</button>
              ))}
            </div>
          </div>

          <div className="ctrl-block">
            <h3>🥦 Dietary Type</h3>
            <div className="diet-type-row">
              <button className={`dt-btn dt-veg${dietType === "Vegetarian" ? " on" : ""}`} onClick={() => setDietType("Vegetarian")}>
                🟢 Vegetarian
              </button>
              <button className={`dt-btn dt-non${dietType === "Non-Vegetarian" ? " on" : ""}`} onClick={() => setDietType("Non-Vegetarian")}>
                🔴 Non-Veg
              </button>
              <button className={`dt-btn dt-vegan${dietType === "Vegan" ? " on" : ""}`} onClick={() => setDietType("Vegan")}>
                🟣 Vegan
              </button>
            </div>
            <div className="btn-group" style={{ marginTop: ".6rem" }}>
              {["Keto", "Paleo", "Mediterranean", "Gluten-Free"].map(t => (
                <button key={t} className={`sel-btn${dietType === t ? " on" : ""}`}
                  style={dietType === t ? { background: "#6366f1", borderColor: "#6366f1", color: "#fff" } : {}}
                  onClick={() => setDietType(t)}>{t}</button>
              ))}
            </div>
          </div>

          <div className="ctrl-block">
            <h3>⚠️ Nutritional Deficiencies</h3>
            <div className="chk-grid">
              {["Vitamin D", "Iron", "B12", "Calcium", "Omega-3", "Zinc", "Magnesium", "Folate"].map(d => (
                <label key={d} className={`chk${deficiencies.includes(d) ? " checked" : ""}`}>
                  <input type="checkbox" checked={deficiencies.includes(d)} onChange={() => toggle(deficiencies, setDeficiencies, d)} />
                  {d}
                </label>
              ))}
            </div>
          </div>

          <div className="ctrl-block">
            <h3>🚫 Allergies / Restrictions</h3>
            <div className="chk-grid">
              {["Gluten", "Dairy", "Nuts", "Shellfish", "Soy", "Eggs", "Fish", "Peanuts"].map(a => (
                <label key={a} className={`chk${allergies.includes(a) ? " checked" : ""}`}>
                  <input type="checkbox" checked={allergies.includes(a)} onChange={() => toggle(allergies, setAllergies, a)} />
                  {a}
                </label>
              ))}
            </div>
          </div>

          <div className="ctrl-block">
            <h3>🔥 Target Calories (optional)</h3>
            <input className="cal-inp" type="number" min="800" max="5000"
              placeholder="e.g. 1800 — leave blank for AI to decide"
              value={calories} onChange={e => setCalories(e.target.value)} />
          </div>

        </div>

        {error && <div className="err-note">⚠️ {error}</div>}

        <button className={`gen-btn${loading ? " loading-state" : ""}`} onClick={handleGenerate} disabled={loading}>
          {loading
            ? <><span className="spinner" /> {loadMsg || "Generating…"}</>
            : "✨ Generate My 7-Day AI Diet Plan"}
        </button>
      </div>

      {plan && <PlanDisplay plan={plan} goal={goal} />}

    </div>
  );
}
