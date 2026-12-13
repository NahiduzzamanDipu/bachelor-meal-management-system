# Bachelor Meal Management System

Production-ready full-stack app for managing a bachelor mess: meals, shopping costs, meal rate, balances, group management, reports, and notifications.

## Tech stack

- **Frontend**: React (Vite) + Tailwind CSS
- **Backend**: Node.js + Express.js
- **Database**: MongoDB (Mongoose)
- **Auth**: JWT access token

## Project structure

```
.
├─ backend/
└─ frontend/
```

## Setup

### 1) Requirements

- Node.js 18+ (recommended)
- MongoDB running locally or a MongoDB Atlas connection string

Optional (local Mongo via Docker):

```bash
docker compose up -d
```

### 2) Environment variables

- Copy `backend/.env.example` → `backend/.env` (and `frontend/.env.example` → `frontend/.env` if overriding `VITE_API_BASE_URL`)
- Fill in values:
  - `MONGO_URI`
  - `JWT_ACCESS_SECRET`
  - `CORS_ORIGIN`
  - `VITE_API_BASE_URL` (leave blank in dev to use the Vite `/api` proxy)

### 3) Install dependencies

From repo root:

```bash
npm install
```

### 4) Run in development

```bash
npm run dev
```

Frontend: `http://localhost:5173`

API: `http://localhost:5000/api/health`

In local development, the Vite dev server proxies `/api/*` to the backend on port `5000` (see `frontend/vite.config.ts`).

If you prefer separate terminals:

```bash
npm run dev:backend
npm run dev:frontend
```

### 5) Build for production

```bash
npm run build
```

### 6) Lint & tests

```bash
npm run lint
npm run test
```

### 7) Run backend in production mode

```bash
npm run start
```

## API (high level)

Base URL: `/api`

- **Health**: `/health`
- **Auth**: `/auth`
- **Users**: `/users`
- **Groups**: `/groups`
- **Meals**: `/meals`
- **Costs**: `/costs`
- **Dashboard**: `/dashboard`
- **Reports**: `/reports/monthly.csv`

## Notes

- Passwords are hashed with bcrypt.
- Protected endpoints require `Authorization: Bearer <token>`.

