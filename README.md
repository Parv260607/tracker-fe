# Smoke Tracker – web app (frontend)

React + Vite + TypeScript + Tailwind + shadcn-style UI + Recharts + React Query. It talks to the REST API in the
separate **cigarette-tracker-backend** repo.

## Quick start

```bash
# 1. start the API (in the backend repo):  npm install && npm run dev      -> http://localhost:4000
# 2. then here:
npm install
cp .env.example .env     # optional for local dev
npm run dev              # http://localhost:5173
```
Sign in with the demo account **demo@example.com / password123** (created automatically by the backend's first run).

## Configuration
| Var | When | Meaning |
| --- | --- | --- |
| `VITE_PROXY_TARGET` | dev | where Vite proxies `/api` (default `http://localhost:4000`) |
| `VITE_API_URL` | build/prod | absolute API base, e.g. `https://api.example.com/api`. Leave unset in dev to use the proxy |

In production the API's `CORS_ORIGIN` must include this app's origin.

## Scripts
`npm run dev` · `npm run build` (type-check + production build to `dist/`) · `npm run typecheck` · `npm run preview`

## Family sharing
*Settings → Family*: create a family and share the invite code, or join with one. Once you share a family, a **"My data / <name>"**
switcher appears in the header. Viewing a member shows their data across every page with a "read-only" banner; Quick Log and all
edit/delete/add controls are hidden. Your own preferences and writes always belong to your account.

## Structure
```
src/
  pages/       Dashboard, SmokingHistory, Purchases, Inventory, Analytics, Expenses, CalendarPage, Goals, Settings, Login
  components/  ui (shadcn-style primitives), layout, shared (stat cards, charts, filters), smoking, purchases
  hooks/       auth + data hooks      lib/  api client, formatting, shared API types
```
All business logic (FIFO, costs, analytics, goal progress, purchase totals) is computed by the API; the UI only formats
and displays. Money arrives as integer paise. Dates are shown in the timezone chosen in Settings.
