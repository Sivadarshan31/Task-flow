# TaskFlow — Full-Stack Task Management Web Application

A responsive, full-stack task management application built with **React + TypeScript + Tailwind CSS** on the frontend, **FastAPI + SQLAlchemy + Alembic** on the backend, and **PostgreSQL** for persistent storage.

## Features

- **Authentication & Authorization**
  - User registration and login with `bcrypt` password hashing and JWT bearer tokens
  - Protected frontend routes and persistent login sessions
  - Strict backend ownership enforcement (users can only view, edit, or delete their own tasks)
- **Task Management (CRUD)**
  - Create, view details, edit, and delete tasks (with confirmation modal)
  - Status tracking (`To Do`, `In Progress`, `Completed`) and priority levels (`Low`, `Medium`, `High`)
  - Due date tracking with automatic overdue detection
- **Dashboard & Analytics**
  - Live database-backed metrics: Total, Pending (`To Do`), In Progress, Completed, Overdue, and Completion Percentage
  - Visual completion progress bar, status distribution, and priority breakdown
  - Recent tasks and upcoming deadlines panels
- **Organization & Responsive UI**
  - Search by title, filter by status/priority/overdue, sort by due date or creation date
  - Responsive layout with desktop sidebar and mobile navigation drawer

---

## Project Structure

```
task management/
├── backend/
│   ├── alembic/                  # Database migrations
│   ├── app/
│   │   ├── core/                 # Config, JWT/bcrypt security, exception handlers
│   │   ├── dependencies/         # Auth dependency (get_current_user)
│   │   ├── models/               # SQLAlchemy models (User, Task)
│   │   ├── routes/               # FastAPI routers (auth, tasks, dashboard)
│   │   ├── schemas/              # Pydantic request/response schemas
│   │   ├── services/             # Business logic & DB queries
│   │   ├── database.py           # SQLAlchemy engine & session
│   │   └── main.py               # FastAPI app entrypoint & CORS
│   ├── tests/                    # Pytest API & authorization tests
│   ├── .env.example
│   ├── alembic.ini
│   ├── pytest.ini
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api/                  # Axios client & API modules
    │   ├── components/           # Layout, modals, badges, protected route
    │   ├── context/              # AuthContext
    │   ├── pages/                # Login, Register, Dashboard, Tasks
    │   ├── types/                # TypeScript interfaces
    │   └── utils/                # Date & overdue helpers
    ├── .env.example
    ├── package.json
    └── vite.config.ts
```

---

## Prerequisites

- **Python** 3.12+
- **Node.js** 18+ and **npm**
- **PostgreSQL** 14+

---

## Setup & Running Locally

### 1. Create the PostgreSQL Database

Open `psql` or pgAdmin and create a database named `task_management`:

```sql
CREATE DATABASE task_management;
```

### 2. Backend Setup

```powershell
cd backend

# Create and activate virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
copy .env.example .env
```

Edit `backend/.env` and set your PostgreSQL credentials in `DATABASE_URL` and a strong `SECRET_KEY`:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/task_management
SECRET_KEY=your-long-random-secret-key-at-least-32-chars
```

Run Alembic database migrations:

```powershell
alembic upgrade head
```

Start the FastAPI server:

```powershell
uvicorn app.main:app --reload --reload-dir app --host 127.0.0.1 --port 8000
```

API documentation will be available at `http://localhost:8000/api/docs`.

### 3. Frontend Setup

In a new terminal:

```powershell
cd frontend

# Install dependencies
npm install

# (Optional) Configure environment variables
copy .env.example .env

# Start Vite development server
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Running Backend Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
