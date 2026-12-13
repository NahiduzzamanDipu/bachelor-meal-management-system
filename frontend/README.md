# Bachelor Meal Management System — Frontend

React + TypeScript + Vite client for the Bachelor Meal Management System.

## Scripts

Run from `frontend/` (or from repo root with `--workspace frontend`):

- `npm run dev` — Start the Vite dev server (`http://localhost:5173`, proxies `/api/*` to `http://localhost:5000`)
- `npm run build` — Type-check with `tsc -b` and build the production bundle into `dist/`
- `npm run lint` — Run ESLint across `src/`
- `npm run preview` — Preview the production build locally

## Environment

Copy `.env.example` to `.env` and optionally set `VITE_API_BASE_URL` when pointing at a remote API instead of the local Vite proxy.
