# FinSight

A full-stack personal finance app: track income and expenses, import bank CSVs, set budgets and savings goals, and see a dashboard calculated from your own records.

Built as a portfolio project with React, Express and MongoDB. It is not a financial product and gives no investment, tax or legal advice.

> **AI features:** ML categorization, anomaly detection, forecasting and an LLM assistant were built during development and then deliberately removed to keep this a plain full-stack app. Categories come from keyword rules.

## Features
- **Accounts**: register, log in, change name/currency/password. Passwords are hashed with bcrypt and sessions use JWTs.
- **Transactions**: add, edit, delete, search, filter by type/category/date, sort and paginate. Category is auto-suggested from the description when you leave it blank.
- **CSV import**: preview before saving, row-level error messages with line numbers, and duplicate detection (importing the same file twice adds nothing).
- **Dashboard**: income, expenses, balance and savings rate for any month, a 6-month trend, spending by category, budget progress and plain-language insights. Everything is calculated from your records; projections are tagged *Estimate*.
- **Analytics**: pick any date range (presets or custom) and compare it with the equal-length period before it: totals, savings rate, category breakdown with change, and a daily or monthly trend.
- **Recurring transactions**: weekly, monthly or yearly rules (rent, salary, subscriptions) that become normal transactions on their dates, with month-end handling and pause/end controls.
- **Export**: download the transactions matching your filters as CSV or JSON.
- **Roles**: `user` and `admin`. Admins get a page with account counts and role management, but cannot read anyone's finances.
- **Budgets**: monthly limits per category with progress bars and over-budget warnings; copy last month's budgets.
- **Savings goals**: targets with deadlines, add or withdraw money safely (atomic updates).
- **Security**: JWT auth, role-based authorization, every query is scoped to the logged-in user, input is validated on both client and server, rate limits on auth routes. See [docs/security.md](docs/security.md).

## Tech stack
| Layer | Tech |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Router, Recharts, Axios |
| Backend | Node.js, Express, Mongoose, zod, JWT, bcryptjs, helmet |
| Database | MongoDB |
| Tests | Jest + supertest (backend), Node test runner (frontend utilities) |
| Deploy | Vercel (frontend), Render (API), MongoDB Atlas, or Docker Compose |

## Architecture
```
Browser (React SPA)
   |  HTTPS, JSON, Authorization: Bearer <JWT>
   v
Express API ---- validate (zod) -> authenticate -> controller -> service
   |                                                    |
   |  Mongoose (every query filtered by userId)         |
   v                                                    v
MongoDB  <------ aggregations for dashboard / budgets --+
```
More: [docs/architecture.md](docs/architecture.md) | [docs/database.md](docs/database.md) | [docs/api.md](docs/api.md) | [docs/security.md](docs/security.md) | [docs/deployment.md](docs/deployment.md)

## Run it locally
Prerequisites: Node.js 18+ and MongoDB (local, or a free Atlas cluster).

```bash
# 1. API (port 5000)
cd backend
cp .env.example .env     # set MONGODB_URI and JWT_SECRET (32+ chars; the file shows how to generate one)
npm install
npm run seed             # optional: demo user demo@finsight.dev / Demo@12345 with sample data
npm run dev
# To get an admin account: register normally, then run:  npm run make-admin -- you@example.com

# 2. Frontend (port 5173), in a second terminal
cd frontend
cp .env.example .env     # leave VITE_API_URL empty locally; Vite proxies /api
npm install
npm run dev
```
Open http://localhost:5173. `http://localhost:5000/api/health` should report `"database": "connected"`.

## Run it on any device, and Postman
- **One command anywhere:** `docker compose up --build`, then open http://localhost:8080 (works on Windows, macOS and Linux).
- **Phone / tablet:** open `http://<your-computer-ip>:8080` (Docker) or `:5173` (dev) on the same Wi-Fi. When deployed over HTTPS it can be installed to the home screen like an app (PWA).
- **Postman:** import `postman/FinSight.postman_collection.json` and a `postman/*.postman_environment.json`; Register once and the token is handled for you. Covers all 33 endpoints with tests.

Details: [docs/devices-and-postman.md](docs/devices-and-postman.md)

## Try it (what to click)
1. Log in as the demo user (or register). The dashboard fills in with the month's numbers, chart, categories, budgets and insights.
2. **Transactions**: add one with the category on *Auto-detect* and the description "Swiggy dinner": it files under Dining. Search, filter and page.
3. **Import CSV** with `docs/sample-transactions.csv`: the preview shows 9 valid rows and 2 invalid (with line numbers). Import, then import again: everything is reported as a duplicate.
4. **Budgets**: add, edit and delete a budget, step back a month and copy budgets forward. Add a transaction in a budgeted category and watch the progress bar move.
5. **Recurring and Analytics**: add a monthly rule starting a few months ago and watch the back-filled transactions appear; then open **Analytics**, pick *Last 90 days* and a custom range, and compare periods. **Export CSV** on the Transactions page downloads your filtered list.
6. **Goals**: create a goal, add and withdraw money (withdrawing more than saved is refused).
7. **Settings**: change your name or password. After a password change, other signed-in browsers are logged out.

## Tests
```bash
cd backend && npm test     # validation, API wiring, ownership checks, CSV import, dashboard maths
cd frontend && npm test    # form validation and month helpers
cd backend && npm run db:check   # needs MongoDB: proves indexes and unique constraints
```
CI (`.github/workflows/ci.yml`) runs both test suites and the frontend build on every push.

## Deploy
Step-by-step for Atlas + Render + Vercel: [docs/deployment.md](docs/deployment.md). Config files: `render.yaml`, `frontend/vercel.json`.

## Project layout
```
backend/   Express API (routes -> controllers -> services -> models), tests, seed script
frontend/  React app (pages, components, services, context), PWA manifest + service worker
postman/   Postman collection and environments
docker-compose.yml  API + MongoDB + web (nginx) in one command
docs/      architecture, database, API, security, deployment, sample CSV
```

## Known limitations
- Money is stored as JS numbers with 2 decimals (a real system would use integer paise/cents).
- Single currency per user (INR formatting by default); no multi-currency conversion.
- Token stored in localStorage and logout is client-side; see [docs/security.md](docs/security.md) for the trade-offs.
- No email verification or password reset.
- Recurring transactions are generated when you open a page, not by a background job.
- Categories are keyword rules, so unusual merchants fall into "Other" until you set them.
- Some tests (Express/Mongo-dependent) were written but not run in the environment where the code was authored; run `npm test` yourself and treat failures as bugs to fix.

## Development history
The project was built in phases (setup, layout, backend, auth, transactions, dashboard, budgets and goals, an AI/ML experiment that was later removed, security review, deployment). Per-phase verification notes live in `docs/phases.md`.
