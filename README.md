# Decision Intelligence Platform

An advanced, production-quality AI-powered Decision Intelligence Platform designed to transform raw business data into structured tables, automated data quality metrics, exploratory summaries, machine learning predictions, and AI-generated business actions.

---

## Technical Architecture

* **Frontend**: Next.js 14 (App Router), React, TypeScript, Tailwind CSS (v4), Framer Motion, and Recharts.
* **Backend**: FastAPI (Python 3.13), Uvicorn.
* **Database**: PostgreSQL (Production/Docker) with out-of-the-box automatic local SQLite fallback (`platform.db`).
* **Analytics Engine**: Pandas, NumPy, Scikit-Learn, XGBoost.
* **AI Core**: Gemini API (`google-generativeai`) for unstructured data parsing, auto-insights, strategic recommendations, and a Conversational Data Assistant (generating and executing safe pandas queries in-memory).
* **Reporting**: ReportLab (for custom PDF reports) and Openpyxl (for Excel workbook exports).

---

## Directory Structure

```
decision-intelligence-platform/
├── backend/
│   ├── app/
│   │   ├── routes/          # API endpoints (Auth, Datasets, ML, Chat)
│   │   ├── services/        # Analytics, ML pipelines, and Gemini services
│   │   ├── auth.py          # Secure JWT auth & PBKDF2 hashing
│   │   ├── config.py        # System environment mappings
│   │   ├── database.py      # SQLAlchemy engine bindings
│   │   ├── main.py          # FastAPI application entry point
│   │   └── models.py        # Database schema definitions
│   ├── storage/             # Uploaded datasets & serialized models
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/             # UI Layouts & routes (Dashboard, Login, Register)
│   │   ├── components/      # Data Uploaders, KPI cards, Quality grids, EDA charts
│   │   └── lib/             # API client, cn class mergers, formatters
│   ├── globals.css          # Tailwind CSS light-theme specifications
│   ├── Dockerfile
│   └── package.json
├── samples/                 # Automatically generated sample datasets
│   ├── sales_performance.csv
│   └── customer_churn.csv
├── docker-compose.yml
├── generate_samples.py
└── README.md
```

---

## Local Setup & Run Instructions

This platform includes a local SQLite fallback database and mock AI responses, meaning it is **fully functional out-of-the-box** without any complex postgres server setups.

### Prerequisite
* Node.js v22+
* Python 3.13+

---

### Step 1: Backend Setup
1. Open a terminal in `backend/` directory.
2. Initialize virtual environment:
   ```bash
   python -m venv .venv
   ```
3. Activate the virtual environment:
   * **Windows (PowerShell)**: `.venv\Scripts\Activate.ps1`
   * **Windows (CMD)**: `.venv\Scripts\activate.bat`
   * **Mac/Linux**: `source .venv/bin/activate`
4. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
5. Create a `.env` file inside `backend/` and add your Gemini key:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   ```
6. Start the FastAPI server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   API Docs will be available at `http://localhost:8000/api/docs`.

---

### Step 2: Frontend Setup
1. Open a terminal in `frontend/` directory.
2. Install Node packages:
   ```bash
   npm install
   ```
3. Start the Next.js development server:
   ```bash
   npm run dev
   ```
4. Access the web interface at `http://localhost:3000`.

---

### Step 3: Containerized Deployment (Docker)
1. Set your Gemini API key in your system environment.
2. Build and launch all services:
   ```bash
   docker-compose up --build
   ```
   This fires up the PostgreSQL database container, compiles the FastAPI API service, and launches the Next.js portal.

---

## Verification & Onboarding

To check out the platform's capabilities:
1. Start the backend and frontend servers.
2. Navigate to `http://localhost:3000` and click **Sign Up** to create a test user, then sign in.
3. In the empty workspace screen, you will be prompted to import data.
4. Open the `samples/` directory which contains two generated business logs:
   * `samples/sales_performance.csv` (Date, Product, Region, Sales Volume, Revenue, Cost)
   * `samples/customer_churn.csv` (Tenure, Monthly Charges, Support Calls, Churn Indicator)
5. Drag-and-drop or select `sales_performance.csv` and click **Ingest and Process**.
6. Select the **EDA Profiler** or **Data Quality** tabs to view distributions, missing heatmaps, and correlation matrices.
7. Click the **Predictive Analytics** tab, select `Churn_Indicator` or `Sales_Volume` as target, choose predictor columns, choose an ML model (Linear, Random Forest, XGBoost), and click **Train**. Once complete:
   * Review accuracy metrics.
   * Review diagnostic charts.
   * Input custom parameters in the **Live Decision Simulator** to generate immediate inferences.
8. Go to the **Conversational Assistant** tab, open a chat session, and ask natural language questions (e.g. *"Show sales volume trends"* or *"Which product represents the highest cost?"*). The assistant will generate and execute Pandas aggregates, returning text summaries alongside custom inline Recharts.
9. Download PDF briefs or clean Excel tables using the **AI Insights** page download center.
