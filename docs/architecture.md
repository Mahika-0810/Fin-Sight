# FinSight Architecture

## Components

| Service | Tech | Responsibility |
|---|---|---|
| `frontend` | React, Vite, Tailwind, Recharts | UI only. Talks to the Express API. |
| `backend` | Express, Mongoose | Auth (JWT), validation, all database access, authorization, keyword-rule categorization. |
| MongoDB | | System of record. Every document carries a `userId`. |

## Key decisions

1. **Express is the only public entry point for data.** Authorization is enforced in one place, and every query is scoped by the authenticated `userId`.
2. **Separate `app.js` and `server.js`** in the backend so tests can use the app without binding a port.
3. **`bcryptjs`** (pure JS) is used instead of native `bcrypt` to avoid build problems on Windows and hosting platforms.

## Request flow (example: dashboard)

1. Browser calls `GET /api/dashboard` with `Authorization: Bearer <JWT>`.
2. Express verifies the JWT and loads the user.
3. MongoDB aggregations, scoped to that user's id, compute monthly and category totals.
4. A pure calculator turns them into cards, charts, budget status and plain insights.

## API conventions
- Base path `/api`. JSON in, JSON out.
- Success: `{ "success": true, ...data }`. Failure: `{ "success": false, "message": "...", "details"?: {...} }`.
- Endpoints are documented in `docs/api.md`.
