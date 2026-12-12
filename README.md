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

### Planned
- [ ] Webhook endpoint registration, signing secrets, and signature verification
- [ ] Ingest pipeline with Zod payload validation and idempotency tracking
- [ ] Automated retry worker with exponential backoff and dead-letter queue routing
- [ ] Manual single and bulk dead-letter event replay from the console
- [ ] Operator authentication (JWT + Google OAuth) and failure alerting (email notifications)
- [ ] Searchable event log, payload inspector, and delivery timeline UI

---

## 3. Technologies Used

- **Database:** MongoDB with Mongoose ODM
- **Backend:** Node.js (ES Modules), Express.js, Helmet, CORS, `express-rate-limit`, Zod, `dotenv`
- **Frontend:** React, Vite, Tailwind CSS, Axios, `lucide-react`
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
│   │   ├── pages/                 # Page-level views
│   │   ├── context/               # Auth & global state
│   │   ├── services/              # API client (Axios)
│   │   │   └── apiClient.js
│   │   ├── App.jsx                # Minimal monochrome landing/status shell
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
│   │   ├── models/                # Mongoose schemas (added in Step 2)
│   │   ├── controllers/
│   │   │   └── healthController.js # GET /api/health (returns server + DB status)
│   │   ├── routes/
│   │   │   └── healthRoutes.js
│   │   ├── services/              # Retry & alert services (added in later steps)
│   │   ├── middleware/
│   │   │   └── errorHandler.js    # Centralized 404 & Express error handler
│   │   ├── app.js                 # Express app setup (CORS, JSON limit 100kb, routes)
│   │   └── server.js              # Entry point: connects DB, then starts server
│   ├── .env.example
│   ├── eslint.config.js
│   └── package.json
├── .gitignore
└── README.md
```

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

- Current milestone only includes the project boilerplate, database connection, `/api/health` endpoint, CI workflow, and monochrome status shell.
- Webhook ingestion, persistence models, retry scheduling, dead-letter replay, authentication, and alerting are not yet implemented.
- Startup requires an active MongoDB connection; `server.js` exits if `connectDatabase()` fails.

---

## 9. AI Development Experience (Code0)

| Task | How Code0 Helped | What I Independently Verified | Final Outcome |
| :--- | :--- | :--- | :--- |
| Step 1: Monorepo Boilerplate, DB Connection, CI & Health Check | Generated the `server/` and `client/` directory structure, Express middleware stack, `connectDatabase.js`, `GET /api/health`, monochrome React status shell, GitHub Actions CI workflow, and initial `README.md`. | Reviewed generated environment variables, Express middleware order, `npm run lint` in `server/`, `npm run build` in `client/`, and local `/api/health` response against MongoDB. | Clean, modular boilerplate passing lint and Vite build checks, ready for Step 2 data models. |
| Step 2: _Upcoming_ | _Pending_ | _Pending_ | _Pending_ |
| Step 3: _Upcoming_ | _Pending_ | _Pending_ | _Pending_ |
