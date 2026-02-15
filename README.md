# Explain-My-Codebase AI 🔥

Explain-My-Codebase is an architectural reasoning system that goes beyond simple code explanation. It maps your codebase's dependency graph, detects architectural patterns (like MVC or Layered architecture), identifies "God Objects," and suggests high-impact refactorings using LLMs.

## Features
- **Polyglot Support**: Analyzes Python, JavaScript, TypeScript (React), and PHP.
- **Architectural Reasoning**: Uses GPT-4o to identify architectural drift and pattern violations.
- **Interactive Visualization**: Explore your codebase structure with a D3.js force-directed graph.
- **Static Metrics**: Detects complexity based on method density and import counts.

---

## 🛠 Prerequisites

Ensure you have the following installed:
- **Python 3.8+**
- **Node.js 18+**
- **PHP 8.0+** & **Composer**
- **OpenAI API Key** (for reasoning features)

---

## 🚀 Getting Started

### 1. Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   ```bash
   python -m venv venv
   # Windows:
   .\venv\Scripts\activate
   # Linux/Mac:
   source venv/bin/activate
   ```
3. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Setup Environment Variables:
   - Copy `.env.example` to `.env`.
   - Add your `OPENAI_API_KEY`.
5. Install Multi-language Helper dependencies:
   - **Node.js Analyzer**: `cd node_analyzer && npm install && cd ..`
   - **PHP Analyzer**: `cd php_analyzer && composer install && cd ..`

### 2. Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```

---

## 🏃 Running the Application

### Start the Backend
From the `backend` directory (with venv activated):
```bash
python main.py
```
*Backend will run on `http://localhost:8000`*

### Start the Frontend
From the `frontend` directory:
```bash
npm run dev
```
*Frontend will run on `http://localhost:5173` (or the port shown in your terminal)*

---

## 🖥 How to Use
1. Open the frontend in your browser.
2. Enter the **absolute path** of any local codebase in the top input field (it defaults to `..` which analyzes this project itself).
3. Click **Analyze Architecture**.
4. Explore the **Dependency Map** and review the **Insights Panel** for patterns and suggestions.
