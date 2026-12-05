# Running FinSight on any device, and testing the API with Postman

## 1. Pick how you want to run it

| Goal | Do this |
|---|---|
| Try it on any computer (Windows, macOS, Linux) with no setup | **Docker**: `docker compose up --build`, then open http://localhost:8080 |
| Open it on your phone or tablet at home | Run it on your computer (Docker or `npm run dev`) and browse to `http://<computer-ip>:8080` (Docker) or `:5173` (dev) on the same Wi-Fi |
| Use it anywhere, install it like an app | Deploy it (see [deployment.md](deployment.md)); the HTTPS site can be installed to the home screen |

### Docker (recommended)
```bash
# optional but sensible: put a real secret in a .env file beside docker-compose.yml
echo "JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")" > .env

docker compose up --build
```
- Web app: http://localhost:8080 (nginx serves the React build and forwards `/api` to the API, so there is no CORS setup).
- API directly (Postman/curl): http://localhost:5000/api/health
- Demo data (the container runs in production mode, which blocks seeding, so override it once):
  `docker compose run --rm -e NODE_ENV=development api node scripts/seed.js` then log in as `demo@finsight.dev` / `Demo@12345`.
- Make an admin: `docker compose run --rm api node scripts/makeAdmin.js you@example.com`
- Stop: `docker compose down` (your data stays in the `mongo-data` volume; add `-v` to wipe it).

### Without Docker (phone on the same Wi-Fi)
`npm run dev` in `frontend/` now listens on all network interfaces and proxies `/api` to the backend, so the phone only needs the frontend address:
1. Start the backend (`backend/`, `npm run dev`) and frontend as in the README.
2. Find your computer's local IP (`ipconfig` on Windows, `ifconfig`/`ip a` elsewhere), e.g. `192.168.1.20`.
3. On the phone open `http://192.168.1.20:5173`.
4. If it does not load, allow Node through the computer's firewall for private networks.

### Install as an app (PWA)
Once the site is served over **HTTPS** (Vercel/Render deploy) or from `localhost`, browsers offer installation:
- Android Chrome / desktop Chrome and Edge: install icon in the address bar, or menu > *Install app*.
- iPhone/iPad Safari: Share > *Add to Home Screen*.

The installed app opens full-screen. The app shell works offline, but **your financial data is never cached**: `/api` calls always go to the server, so you need a connection to see or change numbers. Plain `http://192.168.x.x` addresses can be used in a browser but browsers will not offer installation there.

### What was adjusted for small screens and touch devices
- Fields use 16px text on phones, so iOS Safari no longer zooms in when you tap one.
- Full-height screens use the dynamic viewport (`dvh`) so mobile browser toolbars do not cause phantom scrolling; sheets/modals respect the iPhone home-indicator safe area.
- `viewport-fit=cover`, a web manifest, home-screen icons (including maskable and Apple touch icons) and a service worker.
- The existing responsive layout (slide-in menu below 1024px, horizontally scrollable tables, bottom-sheet modals) is unchanged.

## 2. Postman

Files in [`postman/`](../postman):
- `FinSight.postman_collection.json`: 50 requests covering all 33 endpoints, with tests.
- `FinSight-Local.postman_environment.json`: `baseUrl = http://localhost:5000`
- `FinSight-Deployed.postman_environment.json`: edit `baseUrl` to your Render URL (no trailing slash, no `/api`).

**Setup:** Postman > *Import* > select all three files > choose the environment (top right).

**Use it**
1. Start the API (Docker or `npm run dev`). Run **Health > Health check**; it should say `"database": "connected"`.
2. Run **Auth > Register**. The JWT is saved to the collection variable `token` automatically and every other request sends it as a Bearer token. You do not copy anything by hand.
3. Run any request, or open the collection's **Run** tab and run everything top to bottom. Each request has tests (status code, `success` flag, key fields) and ids such as `txId` and `goalId` are captured for later requests.
4. Folder notes:
   - *Negative & security checks* proves 401/400/404/403 behaviour, including that another user's ids return 404.
   - *Admin* returns 403 for a normal account (that is the expected pass). To exercise it, make an admin, log in as that user with **Auth > Login** (set `userEmail`/`userPassword` collection variables), and set `adminTargetUserId`.
   - *Account (run last)* changes the password; the old token is rejected afterwards and the collection swaps in the new one.
   - *Optional: demo account* logs in as the seeded demo user.

**Command line (CI):** `npx newman run postman/FinSight.postman_collection.json -e postman/FinSight-Local.postman_environment.json`

Note: auth routes allow 20 requests per 15 minutes per IP and one full run uses about 5, so avoid running the whole collection more than 3 times in 15 minutes. If you hit 429, wait or restart the API.
