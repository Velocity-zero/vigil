# Vigil — Operations, Testing & Deployment Guide

## 1. Local & CI Verification Commands

Run all backend and frontend verification checks from `d:\Vigil`:

```powershell
# 1. Backend ESLint check (server/src)
cd d:\Vigil\server
npm run lint

# 2. Backend automated integration & unit tests (node:test + supertest)
npm test

# 3. Node.js syntax check across backend source and tests
Get-ChildItem -Path src,tests -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }

# 4. Frontend production build check (React + Vite + Tailwind CSS)
cd d:\Vigil\client
npm run build
```

### What `server/tests/api.test.js` Covers (No External Network Required)
- `GET /api/health` returns `200` with `{ status: "ok", database, timestamp }`.
- `GET /api/auth/me` without `vigil_token` returns `401 Unauthorized`.
- `POST /api/auth/google` with an empty `{}` body returns `400 Bad Request` (`Validation failed` + field details from `validateRequest`).
- `POST /api/endpoints` without auth cookie returns `401 Unauthorized`.
- `POST /ingest/non-existent-slug` returns `404` using `node:test` mocking on `Endpoint.findOne`.
- `verifyHmacSignature()` validates `sha256=<hex>`, raw `<hex>`, and rejects tampered/mismatched signatures.
- `calculateRetryDelaySeconds()` verifies exponential (`10s -> 30s -> 90s`) and fixed (`10s`) backoff math.
- `classifyDeliveryOutcome()` verifies `2xx` (`DELIVERED`), `4xx` (`DEAD_LETTER` + alert without retrying), `5xx` (`RETRYING`), and exhausted/timeout retries (`DEAD_LETTER` + alert).

---

## 2. Inspecting MongoDB Atlas Live

1. Open [MongoDB Atlas](https://cloud.mongodb.com) and select **Project 0** → **Cluster0** → **Browse Collections**.
2. Open the **`vigil`** database to inspect the 4 collections:
   - `users`: Verify `demo@vigil.dev` (`isDemo: true`) and Google OAuth user records.
   - `endpoints`: Inspect registered endpoints, `slug`, `targetUrl`, `retryPolicy`, and auto-generated `secret`.
   - `webhookevents`: View stored `headers`, `payload`, `status`, `attemptCount`, `nextRetryAt`, and `lastError`.
   - `deliveryattempts`: Inspect chronological HTTP attempts (`attemptNumber`, `httpStatus`, `latencyMs`, `responseBody`, `error`).
3. Click the **Indexes** tab on `webhookevents` to verify:
   - `endpointId_1_status_1_createdAt_-1` (compound dashboard query index)
   - `status_1_nextRetryAt_1` (retry scheduler worker index)
   - `createdAt_1` with **TTL** `expireAfterSeconds: 604800` (auto-purges events after 7 days)
4. Verify **Security → Network Access** allows `0.0.0.0/0` so Render's dynamic outbound IPs can connect to Atlas.

---

## 3. Deployment & Environment Variables

### Backend (`server/` on Render — `https://vigil-api-gtfd.onrender.com`)
- **Root Directory:** `server` | **Build:** `npm install` | **Start:** `npm start`

| Variable | Purpose | Production Value / Example |
| :--- | :--- | :--- |
| `PORT` | HTTP port bound by Express (`server.js`) | Provided automatically by Render (`10000`) |
| `NODE_ENV` | Enables `secure: true` & `sameSite: 'none'` cookies | `production` |
| `MONGO_URI` | MongoDB Atlas SRV connection string | `mongodb+srv://<user>:<password>@cluster0.736bmye.mongodb.net/vigil?retryWrites=true&w=majority&appName=Cluster0` |
| `JWT_SECRET` | Secret signing key for `vigil_token` JWTs | Strong 32+ character random string |
| `CLIENT_URL` | Comma-separated allowed CORS origins (`app.js`) | `http://localhost:5173,https://vigil-two-pink.vercel.app` |
| `GOOGLE_CLIENT_ID` | Optional Google OAuth client ID for `OAuth2Client` | Your Google OAuth Client ID (if enabled) |
| `RESEND_API_KEY` | Optional Resend API key for HTTPS (port 443) DLQ alerts on Render Free tier | `re_...` (recommended on Render Free tier since outbound SMTP 25/465/587 is blocked) |
| `RESEND_FROM_EMAIL` | Optional sender header for Resend API | Defaults to `Vigil Alerts <onboarding@resend.dev>` |
| `ALERT_EMAIL_USER` | Optional Gmail address for local Nodemailer SMTP DLQ alerts | Used when `RESEND_API_KEY` is unset; falls back to `[AlertService - Dry Run]` |
| `ALERT_EMAIL_PASS` | Optional Gmail App Password for local Nodemailer SMTP DLQ alerts | Used when `RESEND_API_KEY` is unset; falls back to `[AlertService - Dry Run]` |

### Frontend (`client/` on Vercel — `https://vigil-two-pink.vercel.app`)
- **Root Directory:** `client` | **Framework:** Vite | **SPA Routing:** `client/vercel.json` rewrites `/(.*)` to `/index.html`.

| Variable | Purpose | Production Value |
| :--- | :--- | :--- |
| `VITE_API_URL` | Base API URL baked into Vite bundle at build time | `https://vigil-api-gtfd.onrender.com` (no trailing slash) |
| `VITE_GOOGLE_CLIENT_ID` | Optional Google Sign-In client ID | Leave empty if using 1-click Demo Developer login |

### Cross-Origin Cookie & Proxy Configuration
- `app.set('trust proxy', 1)` ensures Render's reverse proxy `X-Forwarded-*` headers are trusted for `express-rate-limit` and `Secure` cookies.
- `app.js` parses comma-separated `CLIENT_URL` entries into `allowedOrigins` while still allowing non-browser requests (`!origin`) for `POST /ingest/:slug` and `curl`.
- `authController.js` sets `sameSite: 'none'` and `secure: true` when `NODE_ENV === 'production'`, allowing the Vercel origin (`vigil-two-pink.vercel.app`) to store and send the HTTP-only `vigil_token` cookie to Render (`vigil-api-gtfd.onrender.com`).

---

## 4. CI/CD Pipeline (`.github/workflows/ci.yml`)

Triggered automatically on every `push` and `pull_request` targeting `main` with two parallel jobs on `ubuntu-latest` (Node.js `22`):

1. **`server-check`** (`working-directory: server`):
   - Installs dependencies (`npm ci` if lockfile exists, else `npm install`)
   - Runs `npm run lint` (`eslint src`)
   - Runs `npm test` (`node --test tests/*.test.js`)
   - Runs `find src -type f -name "*.js" -exec node --check {} +`
2. **`client-check`** (`working-directory: client`):
   - Installs dependencies
   - Runs `npm run build` (`vite build`) to verify zero React/Tailwind/Vite bundle errors
