# Vigil — Code Flow, File Map & API Reference

## 1. Complete File-by-File Map

### Backend (`server/`)

| File Path | Responsibility |
| :--- | :--- |
| `server/src/server.js` | Loads `dotenv/config`, connects to MongoDB via `connectDatabase()`, starts `startRetryScheduler()`, and binds Express on `PORT`. |
| `server/src/app.js` | Configures `trust proxy`, Helmet, multi-origin CORS (`CLIENT_URL`), `/api` rate limiter, `cookie-parser`, `100kb` JSON parser with `req.rawBody` capture, routes, and error handlers. |
| `server/src/config/connectDatabase.js` | Exports `connectDatabase()` to connect Mongoose to `process.env.MONGO_URI` with startup logging. |
| `server/src/models/User.js` | Mongoose schema for Google OAuth and Demo Developer accounts (`googleId`, `email`, `name`, `avatar`, `isDemo`). |
| `server/src/models/Endpoint.js` | Mongoose schema for webhook routes (`userId`, `name`, `slug`, `targetUrl`, `secret`, `retryPolicy`, `alertEmail`, `isActive`). |
| `server/src/models/WebhookEvent.js` | Mongoose schema for ingested payloads (`endpointId`, `headers`, `payload`, `status`, `attemptCount`, `nextRetryAt`, `lastError`) + dashboard, worker, and 7-day TTL indexes. |
| `server/src/models/DeliveryAttempt.js` | Mongoose schema logging every delivery attempt (`eventId`, `attemptNumber`, `httpStatus`, `responseBody`, `latencyMs`, `error`). |
| `server/src/middleware/requireAuth.js` | Reads and verifies the HTTP-only `vigil_token` JWT cookie, attaching `req.user` (`{ id, email, name }`) or returning `401`. |
| `server/src/middleware/validateRequest.js` | Reusable `validateRequest(zodSchema)` middleware validating `req.body` and returning structured `400` field errors. |
| `server/src/middleware/errorHandler.js` | Exports `notFoundHandler` (`404`) and centralized `errorHandler` formatting unexpected `5xx`/custom errors. |
| `server/src/controllers/healthController.js` | `checkHealth()` returns `{ status: "ok", database, timestamp }` based on `mongoose.connection.readyState`. |
| `server/src/controllers/authController.js` | Implements `loginWithGoogle`, `loginAsDemo`, `getCurrentUser`, and `logout` using `vigil_token` HTTP-only cookies. |
| `server/src/controllers/endpointController.js` | Implements `listEndpoints`, `createEndpoint`, `updateEndpoint`, and `deleteEndpoint` (with cascade cleanup of events/attempts). |
| `server/src/controllers/ingestController.js` | Implements `verifyHmacSignature()` and `ingestWebhook()` (`202 Accepted` hot path + async `deliverWebhookEvent()` dispatch). |
| `server/src/controllers/eventController.js` | Implements `getEventStats`, `listEvents`, `getEventDetails`, and `replayEvent` scoped to `req.user.id`. |
| `server/src/controllers/simulatorController.js` | In-memory 5-switch fault simulator (`getSimulatorState`, `updateSimulatorMode`, `handleMockTarget`). |
| `server/src/routes/healthRoutes.js` | Mounts `GET /` → `checkHealth`. |
| `server/src/routes/authRoutes.js` | Mounts `/google`, `/demo`, `/me`, `/logout` with Zod validation and `requireAuth`. |
| `server/src/routes/endpointRoutes.js` | Mounts authenticated `/api/endpoints` CRUD routes with Zod request schemas. |
| `server/src/routes/ingestRoutes.js` | Mounts `POST /:slug` with a dedicated 60 req/min `ingestRateLimiter` and Zod payload validation. |
| `server/src/routes/eventRoutes.js` | Mounts authenticated `/stats`, `/`, `/:id`, and `/:id/replay` routes. |
| `server/src/routes/simulatorRoutes.js` | Mounts authenticated `/state`, `/mode`, and public `/mock-target`. |
| `server/src/services/deliveryService.js` | Exports `calculateRetryDelaySeconds()`, `classifyDeliveryOutcome()`, and `deliverWebhookEvent()` (`4000ms` timeout + attempt persistence). |
| `server/src/services/retryScheduler.js` | Exports `startRetryScheduler()` and `stopRetryScheduler()`, polling due `RETRYING` events every 5s with an `isProcessing` guard. |
| `server/src/services/alertService.js` | Exports `sendDeadLetterAlert()`, sending Nodemailer emails when configured or logging `[AlertService - Dry Run]` safely. |
| `server/tests/api.test.js` | Automated `node:test` + `supertest` suite (8 tests) verifying health, auth, Zod validation, ingest 404, HMAC, and retry math. |

### Frontend (`client/`)

| File Path | Responsibility |
| :--- | :--- |
| `client/src/main.jsx` | Mounts React `<App />` into `#root` and loads `index.css`. |
| `client/src/index.css` | Tailwind CSS v4 entry (`@import "tailwindcss";`). |
| `client/src/App.jsx` | Wraps app in `AuthProvider`, routes between `LoginPage` and `AuthenticatedShell`, and polls `/api/health` every 30s. |
| `client/src/context/AuthContext.jsx` | Calls `GET /api/auth/me` on load and provides `user`, `loading`, `authError`, `loginWithGoogle`, `loginAsDemo`, and `logout`. |
| `client/src/services/apiClient.js` | Credentialed Axios instance (`withCredentials: true`), API helpers for all routes, and Web Crypto `computeHmacSha256Hex()`. |
| `client/src/components/Navbar.jsx` | Top header with Vigil branding, live health badge, operator pill, Logout button, and 3-tab navigation bar. |
| `client/src/components/ReplayButton.jsx` | Animated replay button with idle, spinning replaying, and confirmed replayed feedback states. |
| `client/src/components/StatusBadge.jsx` | Monochrome `StatusBadge` component plus `formatShortId`, `formatTimestamp`, and `formatRetryCountdown` helpers. |
| `client/src/components/VigilLogo.jsx` | Architectural two-stroke geometric monochrome SVG brand mark used in the navbar, login screen, and splash loader. |
| `client/src/components/EventInspectorModal.jsx` | Event metadata modal with `Replay Event`, live-polling attempt timeline, and copyable Payload/Headers JSON viewer. |
| `client/src/components/EndpointFormModal.jsx` | Create/Edit endpoint modal with retry policy inputs and 1-click `Use Built-in Mock Merchant Server` preset. |
| `client/src/pages/LoginPage.jsx` | Monochrome glassmorphic login screen with 1-click `Continue as Demo Developer` and seamless pill Google Sign-In (`@react-oauth/google`). |
| `client/src/pages/DashboardPage.jsx` | Overview & Events tab with 4 KPI cards, status/endpoint filters, silent 3s background auto-refresh, manual Refresh button, pagination, and inline replay. |
| `client/src/pages/EndpointsPage.jsx` | Endpoints manager listing target URLs, Active/Paused toggles, Ingest URL copy button, and Edit/Delete confirmation. |
| `client/src/pages/SandboxPage.jsx` | 30-second interactive demo stage pairing Razorpay ₹999 Checkout (HMAC modes) with the 5-switch fault simulator and 2s event strip. |

---

## 2. End-to-End Request Paths

### A. Authentication & Cross-Origin Session Flow
1. On initial mount, `AuthContext.jsx` (`useEffect`) calls `fetchCurrentUser()` → `GET /api/auth/me` with `withCredentials: true`.
2. When unauthenticated, `requireAuth.js` finds no `req.cookies?.vigil_token` and returns `401`, so `App.jsx` renders `LoginPage.jsx`.
3. Clicking **Continue as Demo Developer** invokes `loginAsDemo()` → `POST /api/auth/demo` (`authController.js`), which upserts `demo@vigil.dev`, signs a 7-day JWT with `JWT_SECRET`, and sets the HTTP-only `vigil_token` cookie:
   - Localhost (`NODE_ENV !== 'production'`): `httpOnly: true, secure: false, sameSite: 'lax'`
   - Production Render (`NODE_ENV === 'production'`): `httpOnly: true, secure: true, sameSite: 'none'` (required for cross-origin Vercel → Render requests, enabled alongside `app.set('trust proxy', 1)` and comma-separated `CLIENT_URL` CORS matching in `app.js`).
4. Google Sign-In (`POST /api/auth/google`) validates `{ credential }` via `validateRequest(googleAuthSchema)`, verifies the Google ID token via `OAuth2Client.verifyIdToken()`, upserts `User`, and sets the same `vigil_token` cookie.

### B. Ingest, HMAC Verification, Delivery & Retry Flow
1. `express.json({ limit: '100kb', verify })` in `app.js` captures the exact raw byte buffer into `req.rawBody` before JSON parsing.
2. `POST /ingest/:slug` passes through `ingestRateLimiter` (60 requests/min keyed by `${req.ip}:${req.params.slug}`) and `validateRequest(webhookPayloadSchema)` (accepting JSON objects or arrays).
3. `ingestWebhook()` queries `Endpoint.findOne({ slug, isActive: true })` (returning `404` if missing or paused).
4. If `x-webhook-signature` is present, `verifyHmacSignature()` computes HMAC-SHA256 over `req.rawBody || JSON.stringify(req.body)` with `endpoint.secret`, strips an optional `sha256=` prefix, and compares buffers via `crypto.timingSafeEqual` (returning `401` on mismatch).
5. A `WebhookEvent` is saved with `status: 'PENDING'`, `202 Accepted` is returned immediately, and `deliverWebhookEvent(event._id)` runs asynchronously in the background (with `.catch(...)` protection).
6. `deliverWebhookEvent()` increments `attemptCount`, sends an HTTP `POST` with a `4000ms` `AbortController` timeout (`x-vigil-event-id` and `x-vigil-attempt` headers), saves a `DeliveryAttempt`, and passes the response to `classifyDeliveryOutcome()`:
   - `2xx` → `DELIVERED`
   - `4xx` → `DEAD_LETTER` + `sendDeadLetterAlert()`
   - `5xx` or network/timeout error → `RETRYING` with `nextRetryAt = now + delaySec * 1000` if `attemptCount <= maxRetries`, otherwise `DEAD_LETTER` + `sendDeadLetterAlert()`.
7. `startRetryScheduler()` runs `processDueRetries()` every `5000ms` (guarded by `isProcessing`), fetching up to 20 `RETRYING` events with `nextRetryAt <= new Date()` and re-invoking `deliverWebhookEvent()`.

### C. 5-Switch Fault Simulator Flow
1. `SandboxPage.jsx` loads `fetchEndpoints()`, `fetchSimulatorState()`, and `fetchEvents({ limit: 5 })`, then polls state + recent events every `2000ms`.
2. Clicking a fault switch calls `PATCH /api/simulator/mode` (`updateSimulatorMode()`), updating the in-memory `simulatorState` (`mode`: `'ONLINE' | 'DOWN' | 'RESTARTING' | 'BAD_REQUEST' | 'TIMEOUT'`; switching to `RESTARTING` resets `restartingFailuresLeft = 2`).
3. Clicking **Simulate ₹999 Payment** builds a `payment.captured` JSON string, optionally signs it in-browser via `computeHmacSha256Hex()` (or attaches `sha256=invalid_signature_demo_0000`), and calls `POST /ingest/:slug`.
4. When Vigil delivers to `POST /api/simulator/mock-target` (`handleMockTarget`), `ONLINE` (or `RESTARTING` after 2 failures) updates `subscriptionStatus = 'ACTIVE'` and `lastOrder = req.body`.

---

## 3. Complete API Reference

| Method & Path | Auth | Request Body / Query | Success & Error Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Public | — | `200` `{ status, database, timestamp }` |
| `POST /api/auth/google` | Public | `{ credential: string }` | `200` `{ user }` · `400` Zod · `401` bad token · `503` unconfigured |
| `POST /api/auth/demo` | Public | — | `200` `{ user }` (sets `vigil_token` cookie) |
| `GET /api/auth/me` | Cookie | — | `200` `{ user }` · `401` unauthenticated |
| `POST /api/auth/logout` | Public | — | `200` `{ message }` (clears `vigil_token`) |
| `GET /api/endpoints` | Cookie | — | `200` `{ endpoints }` · `401` |
| `POST /api/endpoints` | Cookie | `{ name, targetUrl, slug?, retryPolicy?, alertEmail? }` | `201` `{ endpoint }` · `400` Zod · `401` · `409` duplicate slug |
| `PATCH /api/endpoints/:id` | Cookie | `{ name?, targetUrl?, retryPolicy?, alertEmail?, isActive? }` | `200` `{ endpoint }` · `400` · `401` · `404` |
| `DELETE /api/endpoints/:id` | Cookie | — | `200` `{ message, id }` · `400` · `401` · `404` |
| `POST /ingest/:slug` | Public (opt. HMAC) | JSON object/array + opt. `x-webhook-signature` | `202` `{ accepted, eventId, status }` · `400` · `401` bad HMAC · `404` · `429` |
| `GET /api/events/stats` | Cookie | — | `200` `{ total, delivered, retrying, deadLetter, deliveryRate }` · `401` |
| `GET /api/events` | Cookie | Query: `page?`, `limit?`, `status?`, `endpointId?` | `200` `{ events, pagination }` · `400` bad filter · `401` |
| `GET /api/events/:id` | Cookie | — | `200` `{ event, attempts }` · `400` · `401` · `404` |
| `POST /api/events/:id/replay` | Cookie | — | `200` `{ event, attempt }` · `400` · `401` · `404` |
| `GET /api/simulator/state` | Cookie | — | `200` `{ mode, restartingFailuresLeft, subscriptionStatus, lastOrder }` · `401` |
| `PATCH /api/simulator/mode` | Cookie | `{ mode?, subscriptionStatus?, reset? }` | `200` state · `400` Zod · `401` |
| `POST /api/simulator/mock-target` | Public | Any webhook JSON payload | `200` (`ONLINE`/recovered) · `400` (`BAD_REQUEST`) · `503` (`DOWN`/`RESTARTING`) |

---

## 4. Database Schemas & Exact Indexes

| Collection (`Model`) | Fields & Types | Indexes |
| :--- | :--- | :--- |
| `users` (`User`) | `googleId` (String), `email` (String, required, lowercase), `name` (String, required), `avatar` (String), `isDemo` (Boolean, default `false`), `createdAt`/`updatedAt` (timestamps) | `{ googleId: 1 }` (`unique: true, sparse: true`), `{ email: 1 }` (`unique: true`) |
| `endpoints` (`Endpoint`) | `userId` (ObjectId → `User`, required), `name` (String, required), `slug` (String, required), `targetUrl` (String, required), `secret` (String, required, 64-char random hex default), `retryPolicy` (`{ strategy: 'EXPONENTIAL'\|'FIXED', maxRetries: 0..10, baseDelaySec: 5..300 }`), `alertEmail` (String, lowercase), `isActive` (Boolean, default `true`), timestamps | `{ userId: 1 }`, `{ slug: 1 }` (`unique: true`) |
| `webhookevents` (`WebhookEvent`) | `endpointId` (ObjectId → `Endpoint`, required), `headers` (Mixed), `payload` (Mixed, required), `status` (`'PENDING'\|'DELIVERED'\|'RETRYING'\|'DEAD_LETTER'`), `attemptCount` (Number, default `0`), `nextRetryAt` (Date), `lastError` (String), timestamps | `{ endpointId: 1, status: 1, createdAt: -1 }` (dashboard filter), `{ status: 1, nextRetryAt: 1 }` (retry worker), `{ createdAt: 1 }` (`expireAfterSeconds: 604800` 7-day TTL) |
| `deliveryattempts` (`DeliveryAttempt`) | `eventId` (ObjectId → `WebhookEvent`, required), `attemptNumber` (Number, required), `httpStatus` (Number), `responseBody` (String), `latencyMs` (Number), `error` (String), timestamps | `{ eventId: 1, attemptNumber: 1 }` |
