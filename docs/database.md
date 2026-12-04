# Database design

MongoDB via Mongoose. Every collection has `createdAt` / `updatedAt` (Mongoose `timestamps`).
Every user-owned document has a `userId` and **every query must filter on it**. This is how one user is prevented from seeing another's data.

```
User 1 ──< Transaction
     1 ──< Budget            (unique: user + month + category)
     1 ──< SavingsGoal
     1 ──< RecurringRule ──< Transaction   (generated ones carry recurringId)
```

| Collection | Key fields | Indexes |
|---|---|---|
| User | name, email, passwordHash (hidden), role (`user`/`admin`), passwordChangedAt, currency | `email` unique, `role` |
| Transaction | userId, type, amount, category, description, date, categorySource, categoryConfidence, importHash, recurringId | `{userId,date}`, `{userId,type,date}`, `{userId,category,date}`, unique partial `{userId,importHash}` |
| Budget | userId, month `YYYY-MM`, category, limit | unique `{userId,month,category}` |
| SavingsGoal | userId, name, targetAmount, currentAmount, deadline | `{userId,createdAt}` |
| RecurringRule | userId, type, amount, category, description, frequency, startDate, endDate, active, occurrenceIndex, nextDate | `{userId,createdAt}`, `{userId,active,nextDate}` |

## Decisions
- **Derived numbers are not stored.** Budget "spent", goal progress and dashboard totals are calculated from transactions, so they cannot go out of date.
- **Amounts are positive numbers** with at most 2 decimals; `type` carries the sign. Plain `Number` is fine for a portfolio app. A production system would store integer minor units (paise/cents) to avoid floating-point drift.
- **Category lists are validated per type** (`utils/constants.js`) so the database and the categorizer always agree on labels.
- **Duplicate CSV rows** are caught by a unique partial index on `importHash`, which is safe even if two imports run at once (a check-then-insert in code would not be).
- **`passwordHash` has `select: false`** and is stripped from JSON.
- **Recurring rules create ordinary transactions.** A rule only stores the schedule. Due occurrences are turned into real `Transaction` documents when a screen that reads money data is opened (no background job, which suits free hosting that sleeps). Dashboard, budgets, analytics and export therefore need no special cases. Each generated transaction gets `importHash = sha256(rule + date)`, so the existing unique index guarantees one transaction per occurrence even when two requests race; the rule itself is advanced with a compare-and-set on `occurrenceIndex`.
- **Occurrence dates are computed from the start date and an index**, not from the previous date, so a rule starting on the 31st gives 31, 28 (or 29), 31, 30 and never drifts to the 28th.
- **Analytics uses `$facet`**: totals, category breakdown and trend are computed in one pass over the matched documents (served by the `{userId,date}` index) for the chosen period and for the equal-length period before it.
- **Roles live on the user document** and are read from the database on every request (not copied into the JWT), so removing admin rights takes effect immediately.
