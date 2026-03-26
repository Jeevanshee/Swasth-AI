<div align="center">
  
# 🌟 Swasth AI - Intelligent Health Assistant

<p align="center">
  A comprehensive, AI-powered health management platform featuring a high-performance React frontend and a robust FastAPI backend.
</p>

</div>

---

## 🚀 Overview

Swasth AI is designed to revolutionize personal healthcare by providing an intuitive, all-in-one health management ecosystem. From intelligent disease awareness to personalized diet planning and secure medical report analysis, Swasth AI empowers users to take control of their well-being.

Built with premium aesthetics (Glassmorphism design, vibrant dark mode) and modern technologies, this platform ensures a seamless, dynamic, and engaging user experience.

## ✨ Key Features

- **🤖 AI Health Chatbot**: Intelligent disease awareness, care guides, and empathetic support powered by state-of-the-art NVIDIA NIM APIs.
- **⚕️ Interactive Symptom Checker**: A dynamic, body-map-based symptom analysis tool to help users identify potential health concerns quickly.
- **🥗 Smart Diet Planner**: Generates personalized 7-day meal plans based on user goals (weight loss/gain), preferences, and dietary restrictions using Groq/NVIDIA AI integrations.
- **📄 Medical Report Scanner**: Securely analyze and summarize complex medical reports using the powerful continuous streaming of NVIDIA Qwen3.5-122b models via SSE (Server-Sent Events).
- **🧠 Mental Health Support**: Dedicated mental health feedback section that processes user input and generates empathetic, actionable AI responses.
- **📊 Real-time Health Dashboard**: A beautifully animated, interactive dashboard providing a comprehensive overview of user health metrics.
- **🔒 Secure Authentication**: Robust session management and secure user authentication using JWT, bcrypt for password hashing, and Supabase (PostgreSQL) for reliable data persistence.

## 🛠️ Technology Stack

### Frontend
- **Framework**: React.js with Vite for lightning-fast builds.
- **Styling**: Custom CSS Modules with Glassmorphism, smooth gradients, and micro-animations for a premium feel.
- **Components**: Framer Motion for animations, Recharts for data visualization, and Lucide React for iconography.

### Backend
- **Framework**: Python FastAPI for high-performance, asynchronous API endpoints.
- **AI Integrations**: NVIDIA NIM API (Qwen models) and Groq API.
- **Database & Auth**: Supabase (PostgreSQL), JWT, and bcrypt.

## 📂 Project Structure

```bash
swasth-ai/
├── backend/                 # Python FastAPI Backend
│   ├── main.py             # Entry point and API routes
│   ├── services/           # AI and business logic implementations
│   ├── venv/               # Virtual Environment
│   └── requirements.txt    # Python dependencies
│
└── frontend/                # React + Vite Frontend
    ├── src/
    │   ├── components/     # Reusable UI components (Layout, Cards)
    │   ├── pages/          # Main Application Pages (Dashboard, Chat, Diet, etc.)
    │   ├── context/        # React Context (User State)
    │   └── App.jsx         # Main Router Setup
    └── package.json        # Node dependencies
```

## ⚙️ Getting Started

### Prerequisites
- Python 3.8+
- Node.js 16+

### 1. Backend Setup

Navigate to the backend directory and set up the Python environment:

```bash
cd backend
# Windows
python -m venv venv
venv\Scripts\activate
# Mac/Linux
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

Set up your `.env` file in the `backend` directory with necessary appropriate API keys (NVIDIA, Groq, Supabase, JWT Secret).

Run the FastAPI server:
```bash
python -m uvicorn main:app --reload --port 8000
```

### 2. Frontend Setup

Navigate to the frontend directory and install dependencies:

```bash
cd frontend
npm install
```

Configure your `.env` in the `frontend` folder with the backend API URL.

Run the development server:
```bash
npm run dev
```

## 🛡️ Security & Privacy
Swasth AI prioritizes user privacy. All authentication is strictly managed using industry-standard JWTs and bcrypt hashing. No medical queries or uploaded reports are used to train public models, and session states are securely handled.

---
<div align="center">
  <i>Built with ❤️ for a healthier tomorrow.</i>
</div>
