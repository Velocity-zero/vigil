# Vigil — Webhook Ingest & Dead-Letter Replay Console

## 1. Project Name & Description

**Vigil** is a MERN-stack Webhook Ingest & Dead-Letter Replay Console for receiving incoming webhook payloads, tracking delivery attempts, capturing failed events in a dead-letter queue, and replaying events safely.

---

## 2. Problem Statement & Core Features

Third-party webhook producers (payments, authentication, source control, and SaaS integrations) often drop events or fail silently when downstream handlers experience transient outages, schema mismatches, or timeouts. Without an ingest log and dead-letter replay workflow, teams lose critical events or must manually reconstruct payloads.

### Implemented
- [x] Monorepo structure (`client/`, `server/`, `.github/workflows/ci.yml`)
- [x] Express API server with Helmet, CORS, rate limiting, `100kb` JSON body limit, and centralized error handling
- [x] MongoDB connection module (`connectDatabase.js`) with startup verification
- [x] `GET /api/health` endpoint reporting server status, database connection state, and ISO timestamp
- [x] Minimal monochrome React + Vite + Tailwind CSS status shell calling `GET /api/health`
- [x] GitHub Actions CI pipeline running server lint/syntax checks and client production builds
- [x] Core MongoDB Mongoose schemas (`User`, `Endpoint`, `WebhookEvent`, `DeliveryAttempt`) with compound, worker, and 7-day TTL indexes
- [x] Reusable Zod request body validation middleware (`validateRequest.js`)
- [x] Operator authentication (`POST /api/auth/google`, `POST /api/auth/demo`, `GET /api/auth/me`, `POST /api/auth/logout`) using HTTP-only JWT cookies (`vigil_token`)
- [x] React `AuthContext` and monochrome `LoginPage` supporting 1-click Demo Developer login and Google Sign-In

### Planned
- [ ] Webhook endpoint registration, signing secrets, and signature verification
- [ ] Ingest pipeline with Zod payload validation and idempotency tracking
- [ ] Automated retry worker with exponential backoff and dead-letter queue routing
- [ ] Manual single and bulk dead-letter event replay from the console
- [ ] Failure alerting (Nodemailer email notifications on dead-letter transition)
- [ ] Searchable event log, payload inspector, and delivery timeline UI

---

## 3. Technologies Used

- **Database:** MongoDB Atlas with Mongoose ODM
- **Backend:** Node.js (ES Modules), Express.js, Helmet, CORS, `cookie-parser`, `express-rate-limit`, `jsonwebtoken`, `google-auth-library`, Zod, `dotenv`
- **Frontend:** React, Vite, Tailwind CSS, Axios, `@react-oauth/google`, `lucide-react`
- **Tooling & CI:** ESLint, Nodemon, GitHub Actions

---

## 4. Application Architecture

Vigil uses a separated monorepo layout with a stateless Express REST API (`server/`) backed by MongoDB and a React SPA (`client/`) communicating over HTTP JSON.

```text
vigil/
├── .github/
│   └── workflows/
│       └── ci.yml                 # Runs backend & frontend checks on push/PR to main
├── client/                        # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── components/            # Reusable UI components
│   │   ├── pages/
│   │   │   └── LoginPage.jsx      # Monochrome login screen (Demo + Google OAuth)
│   │   ├── context/
│   │   │   └── AuthContext.jsx    # Session verification & auth actions
│   │   ├── services/
│   │   │   └── apiClient.js       # Credentialed Axios API client
│   │   ├── App.jsx                # Auth-gated shell & health status view
│   │   ├── index.css              # Tailwind CSS entry
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/                        # Node.js + Express + Mongoose backend
│   ├── src/
│   │   ├── config/
│   │   │   └── connectDatabase.js # MongoDB connection with clean error logging
│   │   ├── models/
│   │   │   ├── User.js            # Operator & demo user accounts
│   │   │   ├── Endpoint.js        # Webhook target routes & retry policies
│   │   │   ├── WebhookEvent.js    # Ingested payloads, status & 7-day TTL
│   │   │   └── DeliveryAttempt.js # Per-attempt HTTP response & latency logs
│   │   ├── controllers/
│   │   │   ├── authController.js  # Google OAuth, Demo login, /me, logout
│   │   │   └── healthController.js # GET /api/health (returns server + DB status)
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   └── healthRoutes.js
│   │   ├── services/              # Retry & alert services (added in later steps)
│   │   ├── middleware/
│   │   │   ├── errorHandler.js    # Centralized 404 & Express error handler
│   │   │   ├── requireAuth.js     # Verifies HTTP-only vigil_token JWT cookie
│   │   │   └── validateRequest.js # Reusable Zod req.body validation
│   │   ├── app.js                 # Express app setup (CORS, cookies, 100kb JSON, routes)
│   │   └── server.js              # Entry point: connects DB, then starts server
│   ├── .env.example
│   ├── eslint.config.js
│   └── package.json
├── .gitignore
└── README.md
```

### Database Schema & Indexing Strategy

MongoDB was chosen for Vigil because webhook producers emit arbitrary, evolving JSON payloads and HTTP headers (`Mixed` document fields) that store cleanly without brittle migrations, while native TTL and compound indexes handle operational lifecycle at the database layer:

- **`User`** (`googleId` sparse unique, `email` unique lowercase, `name`, `avatar`, `isDemo`) — supports both Google OAuth and zero-config Demo Developer logins.
- **`Endpoint`** (`userId` indexed, `name`, `slug` unique, `targetUrl`, `secret` random hex, `retryPolicy`, `alertEmail`, `isActive`) — maps `/ingest/:slug` to forwarding targets and per-endpoint retry settings.
- **`WebhookEvent`** (`endpointId`, `headers`, `payload`, `status`, `attemptCount`, `nextRetryAt`, `lastError`):
  - `{ endpointId: 1, status: 1, createdAt: -1 }` — fast dashboard filtering and reverse-chronological pagination per endpoint.
  - `{ status: 1, nextRetryAt: 1 }` — efficient polling index for the background retry scheduler.
  - `{ createdAt: 1 }` with `expireAfterSeconds: 604800` — MongoDB TTL index automatically purging webhook events after 7 days.
- **`DeliveryAttempt`** (`eventId`, `attemptNumber`, `httpStatus`, `responseBody`, `latencyMs`, `error`):
  - `{ eventId: 1, attemptNumber: 1 }` — ordered delivery timeline lookups for each webhook event.

---

## 5. Setup & Installation Instructions

### Prerequisites
- Node.js 20+ and npm
- A running MongoDB instance (local MongoDB Community Server or MongoDB Atlas URI)

### 1. Backend Setup (`server/`)
```bash
cd server
npm install
cp .env.example .env
```
Update `server/.env` with your local or Atlas `MONGO_URI` and desired `PORT` (default `5000`).

### 2. Frontend Setup (`client/`)
```bash
cd client
npm install
cp .env.example .env
```
Verify `client/.env` points `VITE_API_URL` to your running backend (default `http://localhost:5000`).

---

## 6. How to Run Locally

Start the backend API server in one terminal:
```bash
cd server
npm run dev
```

Start the frontend Vite dev server in a second terminal:
```bash
cd client
npm run dev
```

Verify the stack:
- Backend health check: open `http://localhost:5000/api/health` (or run `curl http://localhost:5000/api/health`) to confirm `{ "status": "ok", "database": "connected", "timestamp": "..." }`.
- Frontend console: open `http://localhost:5173` and verify the status card displays `Vigil — System Online / Database Connected`.

---

## 7. Screenshots / Live Demo

_Placeholder — Screenshots and live demo links will be added once core webhook ingest and dead-letter replay views are implemented._

---

## 8. Known Limitations

- Webhook ingestion (`/ingest/:slug`), endpoint CRUD, retry scheduling, dead-letter replay, and email alerting are not yet implemented (planned for Step 3).
- Google Sign-In button is disabled unless `VITE_GOOGLE_CLIENT_ID` (client) and `GOOGLE_CLIENT_ID` (server) are configured; the 1-click Demo Developer login works out-of-the-box.
- Startup requires an active MongoDB connection; `server.js` exits if `connectDatabase()` fails.

---

## 9. AI Development Experience (Code0)

| Task | How Code0 Helped | What I Independently Verified | Final Outcome |
| :--- | :--- | :--- | :--- |
| Step 1: Monorepo Boilerplate, DB Connection, CI & Health Check | Generated the `server/` and `client/` directory structure, Express middleware stack, `connectDatabase.js`, `GET /api/health`, monochrome React status shell, GitHub Actions CI workflow, and initial `README.md`. | Reviewed generated environment variables, Express middleware order, `npm run lint` in `server/`, `npm run build` in `client/`, and local `/api/health` response against MongoDB. | Clean, modular boilerplate passing lint and Vite build checks, ready for Step 2 data models. |
| Step 2: Data Models, Validation Middleware & Auth Flow | Created the 4 Mongoose schemas with compound/TTL indexes, `validateRequest` Zod middleware, HTTP-only JWT cookie auth (`requireAuth`, Google OAuth + Demo Developer login, `/me`, logout), `AuthContext`, and monochrome `LoginPage`. | Verified `npm run lint` and `node --check` in `server/`, `npm run build` in `client/`, and tested `/api/auth/demo`, `/api/auth/me`, validation 400 responses, and `/api/auth/logout` against MongoDB Atlas. | Core persistence schema and full cookie-based authentication flow verified and ready for Step 3 webhook engine. |
| Step 3: _Upcoming_ | _Pending_ | _Pending_ | _Pending_ |
