# Vigil — Webhook Ingest & Dead-Letter Replay Console

## 1. Project Name & Description

**Vigil** is a MERN-stack Webhook Ingest & Dead-Letter Replay Console for receiving incoming webhook payloads, tracking delivery attempts, capturing failed events in a dead-letter queue, and replaying events safely.

### Documentation
- [System Architecture & Diagrams](docs/ARCHITECTURE.md) — System overview, Mermaid architecture/sequence/state diagrams, and 10,000 RPS scaling plan
- [Code Flow, File Map & API Reference](docs/CODE_FLOW_AND_API.md) — File-by-file responsibility map, end-to-end request traces, full API reference, and MongoDB indexes
- [Operations, Testing & Deployment](docs/OPERATIONS_AND_TESTING.md) — Local/CI verification commands, Atlas inspection guide, Render/Vercel env matrix, and CI pipeline details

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
- [x] Endpoints CRUD API (`/api/endpoints`) with auto-generated URL-safe slugs and ownership enforcement
- [x] Public webhook ingest hot path (`POST /ingest/:slug`) with dedicated rate limiting, optional HMAC-SHA256 verification, and `202 Accepted` async delivery
- [x] Delivery engine (`deliveryService.js`) with 4000ms `AbortController` timeout, `DeliveryAttempt` logging, and strict `2xx`/`4xx`/`5xx` routing
- [x] Background retry scheduler (`retryScheduler.js`) polling every 5s with exponential (`10s → 30s → 90s`) and fixed backoff
- [x] Dead-letter email alerting (`alertService.js`) via Nodemailer with safe `[AlertService - Dry Run]` fallback
- [x] Events, stats, and manual replay API (`/api/events/stats`, `/api/events`, `/api/events/:id`, `/api/events/:id/replay`)
- [x] 5-switch Fault Simulator & Mock Merchant Target (`/api/simulator/state`, `/api/simulator/mode`, `/api/simulator/mock-target`)
- [x] Monochrome operator navigation shell (`Navbar.jsx`) with 3 tabs: Overview & Events, Endpoints, and Live Sandbox
- [x] `DashboardPage.jsx` with 4 KPI stat cards, status/endpoint filters, 3s auto-refresh toggle, pagination, and inline replay
- [x] `EventInspectorModal.jsx` with metadata, Replay button, chronological Delivery Attempts timeline, and Raw JSON Payload/Headers copy viewer
- [x] `EndpointsPage.jsx` & `EndpointFormModal.jsx` with active/paused toggles, 1-click Copy Ingest URL, edit/delete confirmation, and 1-click Built-in Mock Merchant Server preset
- [x] `SandboxPage.jsx` side-by-side 30-second demo stage (Razorpay ₹999 Checkout + Web Crypto HMAC-SHA256 signing + 5 Fault Switches + live auto-polling event strip)
- [x] Automated backend unit & integration test suite (`node:test` + `supertest`) wired into GitHub Actions CI
- [x] Production deployment hardening (`trust proxy`, multi-origin CORS, `SameSite=None; Secure` cross-origin cookies, and `client/vercel.json` SPA rewrites)

### Planned
- [ ] Bulk DLQ replay actions and webhook delivery latency charts (optional enhancements)

---

## 3. Technologies Used

- **Database:** MongoDB Atlas with Mongoose ODM
- **Backend:** Node.js (ES Modules), Express.js, Helmet, CORS, `cookie-parser`, `express-rate-limit`, `jsonwebtoken`, `google-auth-library`, Nodemailer, Zod, `dotenv`
- **Frontend:** React, Vite, Tailwind CSS, Axios, `@react-oauth/google`, `lucide-react`
- **Tooling & CI:** ESLint, Nodemon, `node:test`, Supertest, GitHub Actions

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
│   │   ├── components/
│   │   │   ├── EndpointFormModal.jsx    # Create/Edit endpoint form with mock target preset
│   │   │   ├── EventInspectorModal.jsx  # Timeline, replay & JSON payload/headers modal
│   │   │   ├── Navbar.jsx               # Authenticated header, health badge & 3-tab nav
│   │   │   └── StatusBadge.jsx          # Monochrome status badges & time formatters
│   │   ├── pages/
│   │   │   ├── DashboardPage.jsx        # KPI stats, filters, auto-refresh & events table
│   │   │   ├── EndpointsPage.jsx        # Endpoint CRUD, toggles & ingest URL copy
│   │   │   ├── LoginPage.jsx            # Monochrome login screen (Demo + Google OAuth)
│   │   │   └── SandboxPage.jsx          # Interactive Razorpay checkout & 5-switch simulator
│   │   ├── context/
│   │   │   └── AuthContext.jsx          # Session verification & auth actions
│   │   ├── services/
│   │   │   └── apiClient.js             # Credentialed Axios API client & Web Crypto HMAC
│   │   ├── App.jsx                      # Auth-gated shell & tab router
│   │   ├── index.css                    # Tailwind CSS entry
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vercel.json                  # SPA rewrite rules for Vercel deployment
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
│   │   │   ├── authController.js      # Google OAuth, Demo login, /me, logout
│   │   │   ├── endpointController.js  # CRUD for webhook endpoints
│   │   │   ├── eventController.js     # Stats, event list, timeline & manual replay
│   │   │   ├── healthController.js    # GET /api/health (returns server + DB status)
│   │   │   ├── ingestController.js    # POST /ingest/:slug async webhook ingest
│   │   │   └── simulatorController.js # 5-switch fault simulator & mock target
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── endpointRoutes.js
│   │   │   ├── eventRoutes.js
│   │   │   ├── healthRoutes.js
│   │   │   ├── ingestRoutes.js
│   │   │   └── simulatorRoutes.js
│   │   ├── services/
│   │   │   ├── alertService.js        # Nodemailer DLQ email alerts + dry-run fallback
│   │   │   ├── deliveryService.js     # 4000ms HTTP delivery & status/retry engine
│   │   │   └── retryScheduler.js      # 5s background worker for due RETRYING events
│   │   ├── middleware/
│   │   │   ├── errorHandler.js    # Centralized 404 & Express error handler
│   │   │   ├── requireAuth.js     # Verifies HTTP-only vigil_token JWT cookie
│   │   │   └── validateRequest.js # Reusable Zod req.body validation
│   │   ├── app.js                 # Express app setup (trust proxy, multi-CORS, cookies, 100kb JSON)
│   │   └── server.js              # Entry point: connects DB, then starts server
│   ├── tests/
│   │   └── api.test.js            # Automated API integration & backoff unit tests
│   ├── .env.example
│   ├── eslint.config.js
│   └── package.json
├── docs/
│   ├── ARCHITECTURE.md            # System/sequence/state diagrams & 10,000 RPS design
│   ├── CODE_FLOW_AND_API.md       # File map, request traces, API & schema reference
│   ├── OPERATIONS_AND_TESTING.md  # Verification, Atlas inspection & deployment guide
│   └── screenshots/               # Production console screenshots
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

### API Routes Reference

| Method & Path | Auth | Description |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Server & MongoDB connection health check |
| `POST /api/auth/google` | Public | Verify Google ID token and issue HTTP-only `vigil_token` cookie |
| `POST /api/auth/demo` | Public | 1-click Demo Developer login (`demo@vigil.dev`) |
| `GET /api/auth/me` | Cookie | Return authenticated operator profile |
| `POST /api/auth/logout` | Public | Clear `vigil_token` cookie |
| `GET /api/endpoints` | Cookie | List endpoints owned by current user |
| `POST /api/endpoints` | Cookie | Create endpoint (auto-generates slug if omitted) |
| `PATCH /api/endpoints/:id` | Cookie | Update owned endpoint settings or active flag |
| `DELETE /api/endpoints/:id` | Cookie | Delete owned endpoint |
| `POST /ingest/:slug` | Public (HMAC opt.) | Rate-limited webhook ingest returning `202 Accepted` |
| `GET /api/events/stats` | Cookie | Aggregate event counts & delivery rate |
| `GET /api/events` | Cookie | Paginated event list filterable by `status` and `endpointId` |
| `GET /api/events/:id` | Cookie | Event details with chronological `DeliveryAttempt` log |
| `POST /api/events/:id/replay` | Cookie | Trigger immediate manual replay delivery |
| `GET /api/simulator/state` | Cookie | Read current in-memory 5-switch simulator state |
| `PATCH /api/simulator/mode` | Cookie | Switch fault mode (`ONLINE`, `DOWN`, `RESTARTING`, `BAD_REQUEST`, `TIMEOUT`) or reset |
| `POST /api/simulator/mock-target` | Public | Mock merchant webhook receiver honoring simulator mode |

### Scaling to 10,000 RPS (Architecture & Trade-offs)

Vigil's current implementation is intentionally optimized for clarity and single-instance evaluation on a free-tier cloud deployment. Scaling the ingest and delivery pipeline to **10,000 requests per second** requires four targeted architectural upgrades:

1. **Ultra-Thin Ingest + Durable Message Broker:** Decouple `POST /ingest/:slug` from MongoDB writes and outbound HTTP calls. The ingest tier validates the JSON payload + HMAC signature, publishes the raw event to **Apache Kafka** or **Redis Streams**, and immediately responds `202 Accepted`.
2. **Stateless Horizontal Delivery Worker Pools:** Replace the in-process background call and 5-second interval poller with stateless consumer worker pools behind a load balancer. Workers pull batches from Kafka/Redis, enforce per-target circuit breakers, and write `WebhookEvent` / `DeliveryAttempt` records asynchronously.
3. **Sharded MongoDB & Bounded Hot Storage:** Shard the `WebhookEvent` collection on `endpointId` to distribute write throughput and query load evenly across shards while preserving the 7-day TTL index (`expireAfterSeconds: 604800`) to keep hot working sets in RAM.
4. **Distributed Rate Limiting:** Swap the default in-memory `express-rate-limit` store for a shared **Redis** store (`rate-limit-redis`) so `/ingest/:slug` and `/api/*` rate limits stay consistent across horizontally scaled API instances.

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
- Backend tests & lint: run `npm run lint` and `npm test` inside `server/`.
- Backend health check: open `http://localhost:5000/api/health` (or run `curl http://localhost:5000/api/health`) to confirm `{ "status": "ok", "database": "connected", "timestamp": "..." }`.
- Frontend console: open `http://localhost:5173` and click **Continue as Demo Developer** to access the Overview, Endpoints, and Live Sandbox tabs.

---

## 7. Screenshots / Live Demo

- **Live Frontend (Vercel):** https://vigil-two-pink.vercel.app *(Use **Continue as Demo Developer** for instant 1-click access; allow ~30s on first request if Render free tier is waking from idle.)*
- **Live Backend API Health (Render):** https://vigil-api-gtfd.onrender.com/api/health

### Overview & Events Dashboard
![Vigil Overview and Events Dashboard](docs/screenshots/overview-dashboard.png)

### Live Fault-Injection Sandbox
![Vigil Live Fault-Injection Sandbox](docs/screenshots/live-sandbox.png)

### Event Inspector & Delivery Timeline Modal
![Vigil Event Inspector Modal](docs/screenshots/event-inspector.png)

---

## 8. Known Limitations

- **In-Memory Fault Simulator:** Built-in Fault Simulator state (`mode`, `subscriptionStatus`, `lastOrder`) in `simulatorController.js` is stored in memory—it resets on server restart and is designed for single-instance demos.
- **Single-Process Retry Scheduler:** `retryScheduler.js` uses a single-process 5-second MongoDB poller (`setInterval`); a multi-instance production deployment would migrate to a distributed queue/worker (Kafka, BullMQ, or Redis Streams) to avoid duplicate polling or coordination overhead.
- **Render Cold Starts:** On free-tier Render hosting, the backend spins down after 15 minutes of inactivity, so the first request after idle may take ~30 seconds to cold-start.
- **Optional OAuth Configuration:** Google Sign-In is disabled unless `VITE_GOOGLE_CLIENT_ID` (client) and `GOOGLE_CLIENT_ID` (server) are configured; the 1-click Demo Developer login works out-of-the-box.
- **Database Requirement:** Startup requires an active MongoDB connection; `server.js` exits if `connectDatabase()` fails.

---

## 9. AI Development Experience (Code0)

| Task | How Code0 Helped | What I Independently Verified | Final Outcome |
| :--- | :--- | :--- | :--- |
| Step 1: Monorepo Boilerplate, DB Connection, CI & Health Check | Generated the `server/` and `client/` directory structure, Express middleware stack, `connectDatabase.js`, `GET /api/health`, monochrome React status shell, GitHub Actions CI workflow, and initial `README.md`. | Reviewed generated environment variables, Express middleware order, `npm run lint` in `server/`, `npm run build` in `client/`, and local `/api/health` response against MongoDB. | Clean, modular boilerplate passing lint and Vite build checks, ready for Step 2 data models. |
| Step 2: Data Models, Validation Middleware & Auth Flow | Created the 4 Mongoose schemas with compound/TTL indexes, `validateRequest` Zod middleware, HTTP-only JWT cookie auth (`requireAuth`, Google OAuth + Demo Developer login, `/me`, logout), `AuthContext`, and monochrome `LoginPage`. | Verified `npm run lint` and `node --check` in `server/`, `npm run build` in `client/`, and tested `/api/auth/demo`, `/api/auth/me`, validation 400 responses, and `/api/auth/logout` against MongoDB Atlas. | Core persistence schema and full cookie-based authentication flow verified and ready for Step 3 webhook engine. |
| Step 3: Core Webhook Engine, Retry Worker, DLQ Alerts & Fault Simulator | Implemented `/api/endpoints` CRUD, `/ingest/:slug` async hot path with optional HMAC verification, `deliveryService.js` (4000ms timeout + `2xx`/`4xx`/`5xx` routing), 5s `retryScheduler.js`, `alertService.js` (Nodemailer + dry-run fallback), `/api/events` stats/replay, and the 5-switch `/api/simulator` routes. | Verified `npm run lint`, `node --check`, `npm run build`, and ran an end-to-end test against MongoDB Atlas covering `DOWN` (503 → `RETRYING`), `BAD_REQUEST` (400 → `DEAD_LETTER`), `ONLINE` + manual replay (`DELIVERED` + `subscriptionStatus: ACTIVE`), `RESTARTING` recovery, and `TIMEOUT` (`4000ms` abort). | Full backend webhook ingest, retry, dead-letter, and replay engine verified end-to-end. |
| Step 4: Full Monochrome Frontend Console & Live Sandbox | Built `Navbar`, `DashboardPage` (KPIs, filters, 3s auto-refresh, pagination), `EventInspectorModal` (attempts timeline, JSON copy, replay), `EndpointsPage` / `EndpointFormModal`, and `SandboxPage` (Razorpay ₹999 checkout, browser HMAC-SHA256 signing, 5 fault switches, live 2s polling strip). | Verified `npm run lint` in `server/`, `npm run build` in `client/`, and executed a full live browser test at `http://localhost:5173` (Demo Login → Sandbox → Auto-Create Demo Endpoint → `SERVER DOWN (503)` → Simulate ₹999 Payment → `ONLINE` → Replay → `DELIVERED` & `ACTIVE`). | Complete full-stack MERN console verified end-to-end in the live browser and CI. |
| Step 5: Bug Fixes, Automated Backend Tests, Deployment & Final Verification | Diagnosed and fixed the `429` polling rate-limit lockout and Sandbox HMAC checkbox lock, added `EventInspectorModal` live polling + filter empty-state recovery, created the `node:test` + `supertest` suite (`server/tests/api.test.js`), hardened `trust proxy` / multi-origin CORS / `SameSite=None` cookies + `client/vercel.json`, added the 10,000 RPS scaling architecture, deployed backend to Render & frontend to Vercel, and captured production screenshots. | Executed `npm run lint`, `npm test`, `node --check`, `npm run build`, verified GitHub Actions CI, rotated MongoDB Atlas credentials + configured Network Access, and verified cross-origin cookies, `SERVER DOWN (503)` → `ONLINE (200)` replay, and `ACTIVE` subscription unlock on `https://vigil-two-pink.vercel.app`. | Live production MERN console deployed on Vercel + Render + MongoDB Atlas with green CI and complete documentation. |
