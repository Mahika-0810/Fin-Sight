# Per-phase verification notes

Historical notes from the build, kept for reference. Phases 8-10 (ML categorization, anomaly detection/forecasting, LLM assistant) were removed; their steps are omitted here.

## Verify Phase 1
- `http://localhost:5000/api/health` returns JSON with `"status": "ok"`.
- `http://localhost:5173` shows a card with **API: online** (Database shows `connected` once MongoDB is running).

## Verify Phase 2
- `http://localhost:5173/` landing page; `/login` and `/register` show validation errors on bad input (submit is not connected until Phase 4).
- `http://localhost:5173/dashboard` shows cards, charts, budgets and insights with a **Demo data** badge. All figures are computed from generated sample transactions (`frontend/src/utils/demoData.js`), not real data.
- Resize the window below 1024px: the sidebar becomes a slide-in menu.
- Other sidebar pages say which phase builds them.

## Verify Phase 7
1. Open **Budgets** as the seeded demo user. The current month shows 5 budgets; Dining and Shopping may be near or over their limits (a banner says so).
2. Add a budget, edit its limit, delete it. Try adding the same category twice: you should get a clear "already have a ... budget" message, and the category list should hide used categories.
3. Go to the previous month (arrows), then use **Copy from ...**: budgets are copied, and doing it again copies nothing.
4. Add a transaction in a budgeted category on the Transactions page: the progress bar on Budgets and on the dashboard should move.
5. Create a savings goal, **Add / withdraw** money, try withdrawing more than saved (refused), and edit or delete it.

## Verify Phase 6
The dashboard now reads real data from MongoDB (the "Demo data" badge is gone).
1. Log in as the seeded demo user (`npm run seed`). The cards, 6-month chart, category donut, budgets, recent transactions and insights should all fill in.
2. Use the month selector in the header; the "vs last month" arrows and the charts should change.
3. Add a transaction on the Transactions page, return to the dashboard: totals should have changed by exactly that amount.
4. Register a brand-new account: the dashboard should show the "Nothing to show yet" empty state.

## Verify Phase 5
1. `cd backend && npm run seed` creates a demo account with **sample data** (login: `demo@finsight.dev` / `Demo@12345`). Use `npm run seed -- --reset` to recreate it.
2. Open **Transactions**: search, filter by type/category/date, sort, page through results.
3. Add, edit and delete a transaction. Leave the category on "Auto-detect" and type "Swiggy dinner": it should file under Dining.
4. **Import CSV** with `docs/sample-transactions.csv`. The preview should show 9 valid rows, 2 invalid (with line numbers) and 0 duplicates. Import it, then import it again: everything should now be reported as a duplicate.

## Verify Phase 4
The backend now refuses to start without `MONGODB_URI` and a `JWT_SECRET` of 32+ characters (generate one with the command in `backend/.env.example`).
1. Register at `http://localhost:5173/register`; you land on the dashboard.
2. Refresh the page: you stay logged in. Open `/dashboard` in a private window: you are sent to `/login`.
3. Settings: change your name and password, then log out and sign in with the new password.
4. API examples with curl: [docs/api.md](docs/api.md)

## Verify Phase 3
With MongoDB running and `MONGODB_URI` set in `backend/.env`:
```bash
cd backend && npm run db:check   # builds indexes, proves unique constraints, cleans up
```
Schema design: [docs/database.md](docs/database.md)

## Verify Phase 11
Review and rationale: [docs/security.md](docs/security.md).
1. `cd backend && npm test` (includes the new `security.test.js` and extra password tests).
2. Log in on two browsers, change the password in one: the other is sent to the login page on its next request, the first stays signed in.
3. In production set `CLIENT_ORIGIN` to your exact frontend URL and `TRUST_PROXY=1`.
4. `cd frontend && npm run build` prints separate `react` and `charts` chunks.

