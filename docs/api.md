# API reference

Base URL (dev): `http://localhost:5000/api`. JSON in, JSON out.

Success: `{ "success": true, ... }`
Error: `{ "success": false, "message": "...", "details": { "field": "message" } }`

Protected endpoints need the header `Authorization: Bearer <token>`.

## Health
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | no | API status and database connection state |

## Auth
| Method | Path | Auth | Body | Success |
|---|---|---|---|---|
| POST | `/auth/register` | no | `name`, `email`, `password` | 201 `{ token, user }` |
| POST | `/auth/login` | no | `email`, `password` | 200 `{ token, user }` |
| GET | `/auth/me` | yes | | 200 `{ user }` |
| PATCH | `/auth/me` | yes | `name` and/or `currency` | 200 `{ user }` |
| PUT | `/auth/password` | yes | `currentPassword`, `newPassword` | 200 `{ message, token }` (a fresh token; all older tokens are rejected) |

Rules: password 8-72 chars with at least one letter and one number. Email is trimmed and lowercased.
Errors: 400 validation, 401 bad credentials / missing, invalid or expired token, 409 email already registered, 429 too many attempts (20 per 15 min per IP on auth routes).

**Logout** is done by the client deleting its token. JWTs are stateless, so the server has nothing to invalidate; a stolen token stays valid until it expires (`JWT_EXPIRES_IN`, default 7 days) or the password is changed, which rejects every token issued before the change.

### Try it with curl
```bash
curl -s -X POST localhost:5000/api/auth/register -H 'Content-Type: application/json' \
  -d '{"name":"Asha Rao","email":"asha@example.com","password":"Passw0rd123"}'

curl -s -X POST localhost:5000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"asha@example.com","password":"Passw0rd123"}'

curl -s localhost:5000/api/auth/me -H "Authorization: Bearer <token>"
```

## Transactions (all require auth; every query is scoped to the logged-in user)
| Method | Path | Description |
|---|---|---|
| GET | `/transactions` | List with filters and pagination |
| POST | `/transactions` | Create |
| GET | `/transactions/:id` | Read one |
| PATCH | `/transactions/:id` | Update any fields |
| DELETE | `/transactions/:id` | Delete |
| POST | `/transactions/import` | CSV import (`dryRun: true` previews without saving) |
| POST | `/transactions/suggest-category` | Category suggestion from keyword rules |

**Create body:** `{ type: "income"|"expense", amount: 450.5, date: "2026-11-20", description?: "...", category?: "Dining" }`.
If `category` is omitted it is chosen by keyword rules (`categorySource: "rule"`, `categoryConfidence` 0-1; "Other" when nothing matches). A category you send is stored with `categorySource: "user"`.

`suggest-category` body `{ description, type }` returns `{ suggestion: { category, confidence, source: "rule", needsReview, alternatives: [] } }`. `needsReview` is true when no keyword matched.

**List query params:** `page` (default 1), `limit` (1-100, default 10), `type`, `category`, `search` (matches description or category, case-insensitive), `from` / `to` (`YYYY-MM-DD`, inclusive), `sort` (`date_desc` default, `date_asc`, `amount_desc`, `amount_asc`).
Response: `{ items: [...], pagination: { page, limit, total, totalPages } }`.

**Ownership:** another user's transaction id returns **404** (not 403), so ids cannot be probed. The owner is always taken from the token, never from the request body.

**CSV import** body: `{ csv: "<file text>", dryRun: true|false }`.
- Required columns: `date`, `description`, `amount` (common aliases such as `narration`, `details`, `txn date` also work). Optional: `type` (`income/expense/credit/debit`), `category`.
- Dates `YYYY-MM-DD` or `DD/MM/YYYY` (day first). Amounts may include `₹`, `Rs.` and commas.
- No `type` column: negative amount = expense, positive = income.
- Limits: 2000 rows, 1 MB. Invalid rows are reported with line numbers and skipped; valid rows still import.
- Duplicates: identical (date, type, amount, description) rows already in your account are skipped, so re-importing a file is safe. Identical rows *within* one file are kept (two coffees the same day are legitimate) unless you already have them. A unique database index also guards against two imports racing.
- Response: `{ summary: { totalRows, valid, toImport, duplicates, invalid, imported }, invalid: [{line, errors}], importPreview, duplicatePreview }`.

A sample file to try is in `docs/sample-transactions.csv` (it includes two deliberately bad rows and a repeated transaction).

## Dashboard
| Method | Path | Description |
|---|---|---|
| GET | `/dashboard?month=YYYY-MM` | Everything the dashboard shows. `month` is optional and defaults to the latest month with data |

Response (all figures calculated by MongoDB aggregations from your transactions, never stored):
`hasData`, `month`, `availableMonths`, `allTime` and `current` (`income`, `expenses`, `balance`, `savings`, `savingsRate`), `changes` (`income`, `expenses` as % vs the previous month, or `null` when there is nothing to compare with), `series` (6 months ending at `month`, zero-filled), `categories` (expense totals and shares, largest first), `budgets` (spent, percent, status `ok` < 80% <= `warning` <= 100% < `over`), `recent` (last 6 transactions), `insights`.

**Insights** carry `isEstimate`. `false` means a fact from your records (biggest category, month-on-month change, over-budget). `true` means a projection or what-if scenario (budget pace projection, "trim by 10%"), and the UI labels it "Estimate". The pace projection is a straight line (spent so far / days elapsed x days in month), only appears for the current month after day 5, and is skipped for budgets already exceeded.

## Budgets (auth required)
| Method | Path | Description |
|---|---|---|
| GET | `/budgets?month=YYYY-MM` | Budgets for a month (default: current) with usage and a summary |
| POST | `/budgets` | `{ month, category, limit }`. One budget per category per month (409 if it exists) |
| PATCH | `/budgets/:id` | Change the `limit` only |
| DELETE | `/budgets/:id` | Delete |
| POST | `/budgets/copy` | `{ fromMonth, toMonth }`: copy limits for categories that have no budget in `toMonth` yet. Never overwrites |

Each item in `GET /budgets` has `spent` (calculated from that month's expense transactions, never stored), `percent`, `remaining` and `status`: `ok` (under 80%), `warning` (80-100%), `over` (above 100%). `summary` has `totalLimit`, `totalSpent`, `remaining`, `percent`, `overCount`, `warningCount`. Only expense categories can be budgeted.

## Savings goals (auth required)
| Method | Path | Description |
|---|---|---|
| GET | `/goals` | List, newest first, each with `progressPercent` (capped at 100) and `isCompleted` |
| POST | `/goals` | `{ name, targetAmount, currentAmount?, deadline? }` |
| PATCH | `/goals/:id` | `name`, `targetAmount`, `deadline` (`null` clears it). The saved amount cannot be set here |
| DELETE | `/goals/:id` | Delete |
| POST | `/goals/:id/contribute` | `{ amount }`: positive adds, negative withdraws |

`contribute` is a single atomic database update, so two simultaneous requests cannot overwrite each other, and a withdrawal larger than the saved amount is rejected with 400. A goal can go past 100% if you keep adding.

## Export
`GET /transactions/export?format=csv|json` plus the same filters as the list (`type`, `category`, `search`, `from`, `to`, `sort`). Returns **all** matches (not one page), up to 10,000 rows; the `X-Export-Truncated` header (CSV) or `truncated` field (JSON) says if the cap was hit. Columns: `date,type,amount,category,description`, which the CSV importer accepts, so an export can be re-imported. Text cells starting with `= + - @` are prefixed with `'` so spreadsheets cannot run them as formulas.

## Analytics (auth required)
`GET /analytics?from=YYYY-MM-DD&to=YYYY-MM-DD` (inclusive, max 10 years). Returns:
- `totals`: income, expenses, balance, savingsRate, transactions, avgDailyExpense
- `previousRange` / `previousTotals` / `comparison`: the equal-length period immediately before `from`; `incomeChangePct` / `expenseChangePct` are `null` when there is nothing to compare with, and `hasPreviousData` says so
- `categories`: expense total, share of expenses, count and change vs the previous period, largest first
- `trend`: income/expenses/net per `day` (ranges up to 62 days) or `month`, with empty buckets filled with zero

## Recurring transactions (auth required)
| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/recurring` | | Your rules; also generates anything now due |
| POST | `/recurring` | `type, amount, category, description?, frequency (weekly\|monthly\|yearly), startDate, endDate?` | Start date from 3 years ago to 1 year ahead; past dates are back-filled immediately. Max 50 rules |
| PATCH | `/recurring/:id` | any of `amount, category, description, endDate (or null), active` | Affects future occurrences only |
| DELETE | `/recurring/:id` | | Transactions already generated are kept |

Due occurrences become normal transactions (with `recurringId`) the next time you open transactions, dashboard, budgets, analytics or export. There is no background scheduler.

## Admin (role `admin` only: 401 if not logged in, 403 if not an admin)
| Method | Path | Notes |
|---|---|---|
| GET | `/admin/stats` | `{ users, admins, newUsers7d, transactions }`: counts only |
| GET | `/admin/users?page&limit` | name, email, role, createdAt. No financial data |
| PATCH | `/admin/users/:id/role` | `{ role: "user" \| "admin" }`. You cannot change your own role, and the last admin cannot be demoted |

The first admin is created from the command line: `npm run make-admin -- you@example.com` (add `--revoke` to undo). There is no API for it, and `role` is ignored on register and profile update.

## Security notes
- Passwords are hashed with bcrypt (cost 12); only the hash is stored and it never appears in responses.
- Login returns the same message for unknown email and wrong password, and does equal work for both.
- JWTs use HS256, are verified with the algorithm pinned, and the user is re-loaded from the database on every request.
- The frontend keeps the token in `localStorage`. This is simple but readable by any XSS bug; the alternative is an httpOnly cookie, which needs CSRF protection and cross-site cookie settings when frontend and API are on different domains.
