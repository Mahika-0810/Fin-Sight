# Deployment

Free-tier setup: **MongoDB Atlas** (database), **Render** (API), **Vercel** (frontend). Do them in this order, because each step needs a value from the previous one.

> Not tested here: these steps were written from the platforms' standard behaviour and the project's config, but I could not deploy from my environment. Expect to adjust small details; the Troubleshooting list below covers the likely ones.

## 1. Database (MongoDB Atlas)
1. Create a free cluster at mongodb.com/atlas.
2. **Database Access**: add a user with a strong password (readWrite on any database is fine).
3. **Network Access**: add `0.0.0.0/0`. Render's free tier has no fixed outbound IP, so you cannot narrow this. The database password is what protects it, so make it long.
4. **Connect > Drivers**: copy the connection string and put your database name in it, e.g. `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/finsight?retryWrites=true&w=majority`. URL-encode special characters in the password.

## 2. API (Render)
Option A, Blueprint: push the repo to GitHub, then in Render choose **New > Blueprint** and select it. `render.yaml` creates the service.
Option B, manual: **New > Web Service**, root directory `backend`, build `npm install --omit=dev`, start `node server.js`, health check path `/api/health`.

Environment variables:
| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | the Atlas string from step 1 |
| `JWT_SECRET` | 32+ random characters (Blueprint generates one). Changing it logs everyone out |
| `CLIENT_ORIGIN` | your Vercel URL, set after step 3 (no trailing slash, no `*`) |
| `TRUST_PROXY` | `1` |

Check `https://YOUR-API.onrender.com/api/health`: expect `"status": "ok"` and `"database": "connected"`.

## 3. Frontend (Vercel)
1. **Add New > Project**, import the repo, set **Root Directory** to `frontend` (framework: Vite is detected).
2. Environment variable `VITE_API_URL` = your Render URL, e.g. `https://finsight-api.onrender.com` (no trailing slash, no `/api`). It is baked in at build time, so redeploy after changing it.
3. `frontend/vercel.json` makes page refreshes on routes like `/dashboard` work.
4. Copy the Vercel URL into Render's `CLIENT_ORIGIN` and let Render redeploy.

## 4. Smoke test
Open the Vercel URL, register an account, add a transaction, refresh `/dashboard` (should stay signed in), change the password.
Demo data: `npm run seed` refuses to run when `NODE_ENV=production`, so the live site starts empty. To load the demo user into Atlas, run it from your own machine with `MONGODB_URI` pointing at Atlas and `NODE_ENV` unset. Seeded data is labelled demo data (`demo@finsight.dev`). Only do this on a database you are happy to put demo records in.

## Troubleshooting
- **First request takes ~30-60 s**: Render's free tier sleeps when idle. The app shows a normal error or loading state until the API wakes; refresh once.
- **Browser console shows a CORS error**: `CLIENT_ORIGIN` does not exactly match the page's origin (scheme, host, no trailing slash). Preview URLs on Vercel are different origins; add them comma-separated if you want to use them.
- **Login says too many attempts for everyone**: `TRUST_PROXY` is not set to `1`, so all visitors share one IP.
- **API calls go to the Vercel domain and return 404**: `VITE_API_URL` was not set at build time. Set it and redeploy.
- **Server exits at startup**: Render logs show the missing variable; `JWT_SECRET` must be 32+ characters.
- **Mongo connection timeout**: Atlas network access, or an unescaped character in the password.

## Costs and limits
All three have free tiers, but they change over time and have limits (Atlas free cluster storage, Render sleep and monthly hours). Check each provider's current pricing page before relying on it.
