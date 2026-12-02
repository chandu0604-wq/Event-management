# CAMPUSX — Sapthagiri NPS University Event & Hackathon Platform

**CAMPUSX** is a full-stack, database-driven College Event & Hackathon Management Platform engineered for **Sapthagiri NPS University (SNPSU)**. It unifies event discovery, conflict-free venue scheduling, hackathon team formation & judging leaderboards, automated QR-verified PDF certificates, real-time WebSocket notifications, and role-based analytics dashboards.

---

## 1. Architecture & Technical Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, Framer Motion, Lucide Icons, Recharts, React Hook Form, Zod |
| **Backend** | Python 3.10+, FastAPI, SQLAlchemy 2.0, Pydantic v2, PyJWT, Bcrypt, Alembic, ReportLab, QRCode |
| **Database** | PostgreSQL 16 (Production / Docker) with zero-config SQLite fallback for quick local evaluation |
| **Real-Time** | FastAPI WebSockets (`/ws/notifications`) + in-app toast & bell notification center |

### Repository Structure

```text
├── backend/
│   ├── alembic/                # Alembic database migrations
│   ├── app/
│   │   ├── core/               # Config, DB engine, Bcrypt/JWT security, WebSocket manager
│   │   ├── models/             # Normalized SQLAlchemy ORM models
│   │   ├── routers/            # FastAPI REST & WebSocket endpoints
│   │   ├── schemas/            # Strict Pydantic v2 validation schemas
│   │   ├── services/           # Venue conflict check, PDF+QR certificates, notifications
│   │   ├── main.py             # FastAPI application entrypoint
│   │   └── seed.py             # Idempotent SNPSU seeder (18 events, 4 hackathons, 5 roles)
│   ├── static/media/           # Generated SVG banners & gallery assets
│   ├── tests/                  # Pytest integration suite
│   ├── .env.example
│   ├── alembic.ini
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/         # Glassmorphic UI kit, Navbar, DashboardLayout, EventCard
│   │   ├── context/            # AuthContext & WebSocket real-time notification state
│   │   ├── lib/                # Typed fetch & Blob download API client
│   │   ├── pages/              # Landing, Discovery, EventDetail, Hackathons, Gallery, Verify, Dashboards
│   │   ├── types/              # TypeScript domain interfaces
│   │   ├── App.tsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.ts
├── docs/
│   └── ER_DIAGRAM.md           # Full Mermaid ER diagram & integrity rules
├── docker-compose.yml          # PostgreSQL 16 service
└── README.md
```

---

## 2. Database Schema & Core Rules

The normalized schema is documented with a full **Mermaid ER diagram** in [`docs/ER_DIAGRAM.md`](docs/ER_DIAGRAM.md):
- **Users & RBAC Roles**: `super_admin`, `college_admin`, `organizer`, `teacher`, `student` (`roll_no`, `dept_id`, `year`)
- **Colleges & Departments**: Multi-campus support with CS, AI/ML, ISE, ECE, and Design & Management
- **Venues & Double-Booking Prevention**: Enforces `event.capacity <= venue.capacity` and rejects overlapping `[start_time, end_time)` intervals on the same `venue_id` and `event_date` with HTTP `409 Conflict`
- **Registrations**: Unique constraint `(user_id, event_id)` preventing duplicate registrations
- **Teams & Invitations**: Leader-driven team creation, invite by Email or Roll No (`1SG23...`), accept/decline flow, and automatic event registration linking
- **Hackathons**: Problem statements, min/max team size enforcement, GitHub/Presentation/Demo submissions, 4-criterion judge scoring (`0–25` each), and dynamic ranked Leaderboard
- **Gallery**: Department/Event-tagged media with `admin_approved` moderation workflow
- **Certificates**: Automated PDF generation (`reportlab`) with Unique ID (`CAMPUSX-SNPSU-...`) and embedded QR code (`qrcode`) linking to `/verify/{uid}`

---

## 3. Windows Setup Guide (PowerShell)

### Prerequisites
- **Python 3.10+**
- **Node.js 20+** and **npm**
- **PostgreSQL 16** (or Docker Desktop; optional if using the SQLite `.env.example` default)

### Step 1: Configure & Start the Backend (FastAPI)

Open **PowerShell** in the project root:

```powershell
cd backend

# 1. Create and activate Python virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Install Python dependencies
pip install -r requirements.txt

# 3. Create environment file
Copy-Item .env.example .env
# (Optional) Edit .env to point DATABASE_URL to your PostgreSQL instance:
# DATABASE_URL=postgresql+psycopg2://campusx:campusx_dev_password@localhost:5432/campusx_db

# 4. Run Alembic migrations
alembic upgrade head

# 5. Seed Sapthagiri NPS University demo data (18 events, 4 hackathons, all 5 roles)
python -m app.seed

# 6. Start FastAPI development server
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

> **Using PostgreSQL via Docker?** Run `docker compose up -d postgres` in the project root before step 4, and set `DATABASE_URL=postgresql+psycopg2://campusx:campusx_dev_password@localhost:5432/campusx_db` in `backend\.env`.

Backend API Docs (Swagger UI): `http://127.0.0.1:8000/docs`

### Step 2: Start the Frontend (React + Vite)

Open a **second PowerShell** terminal in the project root:

```powershell
cd frontend

# 1. Install Node packages
npm install

# 2. Start Vite dev server (proxies /api, /static, and /ws to 127.0.0.1:8000)
npm run dev
```

Frontend App URL: `http://localhost:5173`

---

## 4. Demo Accounts (Password: `Password@123`)

On the `/login` page, you can also click any **Demo Role Quick-Fill** button:

| Role | Email | Notes |
| :--- | :--- | :--- |
| **Student (CS)** | `aarav.cs@snpsu.edu.in` | Roll No `1SG23CS001`, has pending team invite, earned certificates (`CAMPUSX-SNPSU-2026-A1B2C3`), and leads `NeuralForge` |
| **Student (AI/ML)** | `diya.aiml@snpsu.edu.in` | Roll No `1SG23AI014`, leads `TensorTitans`, earned certificates |
| **Organizer** | `organizer@snpsu.edu.in` | Create/reschedule events, export CSV rosters, issue certificates |
| **Teacher (Judge)** | `dr.sharma@snpsu.edu.in` | Evaluate hackathon submissions & update live leaderboard scores |
| **College Admin** | `admin@snpsu.edu.in` | Manage colleges, departments, venues, teachers/users, and moderate gallery |
| **Super Admin** | `superadmin@snpsu.edu.in` | Full university-wide administration |

---

## 5. Running Automated Tests

### Backend API Tests (`pytest`)
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

### Frontend Type-Check & Production Build
```powershell
cd frontend
npm run build
```
