# Security and performance review (Phase 11)

Scope: the Express API and React app. What was checked, what was changed, and what is a known trade-off.

## Checked and already in place
| Area | How it is handled |
|---|---|
| Passwords | bcrypt cost 12, 8-72 chars with a letter and a number; hash never returned (`select: false` plus `toJSON`) |
| Login | Same error and same work for unknown email and wrong password (dummy hash) |
| JWT | HS256 pinned on verify, 32+ char secret enforced at startup, user reloaded on every request |
| Authorization | Every query starts from `userId = req.user._id`; other users' ids return 404 |
| Input | zod validation on every body, query and param; unknown fields dropped; objects such as `{"$ne": null}` are rejected because fields must be strings |
| Search | User text is regex-escaped before use in MongoDB queries |
| Abuse | Global limit 300 requests / 15 min / IP; auth routes 20 / 15 min; JSON bodies capped at 1 MB; CSV import capped at 2000 rows |
| Headers | `helmet` defaults, `x-powered-by` off |
| Errors | Unexpected 500s return a generic message in production; stack traces only in development |

## Role-based authorization
- `User.role` is `user` (default) or `admin`. The role is loaded from the database on every request (`protect`), so promoting or demoting takes effect immediately, unlike a role stored in a JWT.
- `authorize('admin')` runs after `protect`: not logged in gives 401, wrong role gives 403.
- Admins see account-level data and counts only. They cannot read other users' transactions, budgets or goals; there is no endpoint for it.
- Guards: no self role changes, the last admin cannot be demoted. (Two admins demoting each other at the exact same moment could still race; fixing that needs a transaction and is not worth it here.)
- `role` cannot be set through register or profile update, and the first admin needs database access (`npm run make-admin`).

## Changed in Phase 11
1. **Password change now logs out other sessions.** `passwordChangedAt` is stored and tokens issued earlier are rejected. The API returns a fresh token and the Settings page saves it, so the current tab stays signed in. Before, a stolen token stayed valid after a password change.
2. **Rate limiting behind a proxy.** New `TRUST_PROXY` setting. Without it, on Render/Heroku every visitor shares the proxy's IP, so one noisy user could lock everyone out of login.
3. **CORS.** Origins are trimmed, `*` is refused at startup, and `credentials` is off (the app sends an Authorization header, not cookies).
4. **Duplicate-key errors no longer echo the conflicting value.**
5. **Production logging** uses the `combined` format; the server shuts down gracefully on SIGTERM (finishes requests, closes MongoDB) and logs unhandled promise rejections.

## Known trade-offs (not fixed, on purpose)
- **Token in `localStorage`.** Simple, but any XSS bug could read it. The alternative (httpOnly cookie) needs CSRF protection and cross-site cookie settings. React escapes output by default and the app never uses `dangerouslySetInnerHTML`.
- **Registration reveals whether an email exists** (409). Hiding it needs email verification, which is out of scope.
- **Logout is client-side only**; a token stays valid until it expires (7 days) or the password changes.
- **Rate limits are per IP, in memory.** Fine for one server; several instances would need a shared store such as Redis.
- **No lockout per account**, only per IP.
- **Money is stored as `Number`** (2 decimals). A real system would use integer paise/cents.

## Performance
- Every user-owned query is served by a compound index starting with `userId` (see `docs/database.md`).
- The dashboard sums with MongoDB aggregations rather than loading transactions into Node. Each load scans that user's transactions; fine into the tens of thousands per user, and the next step would be pre-computed monthly totals.
- Transaction search is a case-insensitive substring match, which cannot use an index. It is always restricted to one user's documents first, so it stays fast at personal scale.
- Pagination uses `skip`/`limit`; very deep pages get slower (cursor pagination would fix that).
- Frontend: signed-in pages are lazy-loaded and React/router and Recharts are separate chunks, so the landing and login pages do not download the charting library. Search input is debounced and requests are cancelled when superseded.
- Not measured: no load testing or bundle-size numbers were taken in this environment. Run `cd frontend && npm run build` to see chunk sizes.
