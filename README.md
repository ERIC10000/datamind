# ⬡ DataMind Platform

A full-stack AI data platform — connect CSV, Excel, and databases, then analyze, visualize, and export your data. Built with React + Vite (frontend), Express (backend), and Supabase (auth + storage + database).

---

## 🗂 Project Structure

```
datamind/
├── frontend/                  # React + Vite
│   └── src/
│       ├── App.jsx            # Root component
│       ├── components/        # Shared UI + Nav
│       ├── lib/               # Supabase client, data engine, hooks
│       └── views/             # Dashboard, Analyze, Visualize, Reports…
│
├── backend/                   # Express API
│   └── src/
│       ├── index.js           # Server entry point
│       ├── middleware/        # JWT auth middleware
│       └── routes/            # /auth, /sources, /health
│
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql   # Run this in your Supabase SQL editor
│
├── .env.example               # Copy → .env and fill in credentials
└── package.json               # Root workspace
```

---

## 🚀 Quick Start (5 minutes)

### 1. Clone & Install

```bash
# Install all dependencies (root + frontend + backend)
npm run install:all
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Open `.env` and fill in your Supabase credentials. You can get them from:
**[supabase.com](https://supabase.com)** → Your Project → **Settings → API**

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_API_URL=http://localhost:3001
```

> **💡 No Supabase yet?** That's fine — the app runs in **demo mode** without it.
> Auth is in-memory and files are not persisted. Just skip Step 3 and run.

### 3. Set Up Supabase Database (optional)

1. Go to your Supabase project → **SQL Editor**
2. Paste the contents of `supabase/migrations/001_initial_schema.sql`
3. Click **Run**

Then create demo users in **Authentication → Users → Add user**:
| Email | Password | Role (in metadata) |
|---|---|---|
| admin@datamind.io | admin123 | admin |
| analyst@datamind.io | ana123 | analyst |
| engineer@datamind.io | eng123 | engineer |

### 4. Run Locally

```bash
npm run dev
```

This starts **both** servers concurrently:

| Service | URL |
|---|---|
| 🌐 Frontend | http://localhost:5173 |
| ⚙️ Backend API | http://localhost:3001 |
| ❤️ Health check | http://localhost:3001/api/health |

---

## 🎮 Demo Accounts

Without Supabase, use these built-in demo accounts on the login screen:

| Role | Email | Password |
|---|---|---|
| Admin | admin@datamind.io | admin123 |
| Analyst | analyst@datamind.io | ana123 |
| Engineer | engineer@datamind.io | eng123 |

---

## ✨ Features

| Feature | Description |
|---|---|
| 📂 **File Upload** | Drag & drop CSV, Excel (.xlsx, .xls) — auto-parsed and profiled |
| 🗄 **Database Connect** | PostgreSQL, MySQL, SQLite, MSSQL, Oracle, BigQuery, Snowflake |
| 📊 **Analyze** | Column profiling, data types, null counts, paginated table view |
| 📈 **Visualize** | Bar, Line, Area, Pie, Scatter, Radar charts — fully configurable |
| 📋 **Reports** | Summary stats, distributions, correlations, CSV/JSON export |
| 🔐 **Auth + Roles** | Admin, Analyst, Engineer, Viewer — role-based nav access |
| ☁️ **Supabase Storage** | Uploaded files stored in Supabase Storage (when configured) |
| 🔄 **Persistence** | Data source metadata persisted across sessions via Supabase |

---

## 🛠 Individual Commands

```bash
# Frontend only
cd frontend && npm run dev

# Backend only
cd backend && npm run dev

# Build frontend for production
npm run build

# Start backend in production
npm run start
```

---

## 🔌 API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Server + DB health check |
| GET | `/api/auth/me` | Get current user profile |
| GET | `/api/auth/users` | List users (admin only) |
| GET | `/api/sources` | List user's data sources |
| POST | `/api/sources` | Save a data source record |
| DELETE | `/api/sources/:id` | Delete a data source |
| GET | `/api/sources/stats` | Usage statistics |

All protected routes require `Authorization: Bearer <supabase_jwt>` header.

---

## 🗄 Database Schema

The Supabase schema includes:

- **`profiles`** — extends Supabase auth users with role, avatar, org
- **`data_sources`** — metadata for connected files and databases
- **`visualizations`** — saved chart configurations
- **`reports`** — saved report definitions
- **`activity_log`** — audit trail of user actions
- **`datasets` storage bucket** — uploaded CSV/Excel files

---

## 🔧 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, Recharts, SheetJS (XLSX) |
| Backend | Node.js, Express 4, Multer |
| Auth | Supabase Auth (JWT) |
| Database | Supabase (PostgreSQL) |
| Storage | Supabase Storage |
| Styling | Inline styles with design tokens (no CSS framework) |
