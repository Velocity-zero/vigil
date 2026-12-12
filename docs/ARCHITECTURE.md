# Vigil — System Architecture

## 1. System Overview

**Vigil** sits between external webhook producers (such as Razorpay, Stripe, or GitHub) and downstream merchant application servers. Instead of letting transient outages (`5xx`), cold-start restarts, or request timeouts silently drop critical events, Vigil:

1. **Decouples Ingestion from Delivery:** `POST /ingest/:slug` validates the payload and optional HMAC-SHA256 signature (`x-webhook-signature`), persists a `WebhookEvent` document in MongoDB with status `PENDING`, and immediately replies **`202 Accepted`**.
2. **Delivers & Audits Every Attempt:** `deliverWebhookEvent()` forwards the payload to the endpoint's `targetUrl` with a `4000ms` `AbortController` timeout and logs every attempt (`httpStatus`, `responseBody` truncated to 500 chars, `latencyMs`, `error`) to the `deliveryattempts` collection.
3. **Classifies Failures Accurately:**
   - **`2xx`:** Marks the event `DELIVERED`.
   - **`4xx`:** Recognizes a non-retryable client/schema error, routes directly to `DEAD_LETTER`, and invokes `sendDeadLetterAlert()`.
   - **`5xx` / Network / Timeout:** Schedules automatic retries via `retryScheduler.js` using `EXPONENTIAL` (`baseDelaySec * 3^(attemptCount - 1)`, e.g. `10s -> 30s -> 90s`) or `FIXED` backoff until `maxRetries` is exhausted, then moves to `DEAD_LETTER` and alerts.
4. **Enables Safe Manual Replay & Interactive Fault Testing:** Operators inspect payloads, headers, and chronological attempt timelines in the React console (`https://vigil-two-pink.vercel.app`), trigger immediate replays (`POST /api/events/:id/replay`), or test all failure modes end-to-end against the built-in 5-switch mock merchant target (`/api/simulator/mock-target`).

---

## 2. System Architecture Diagram

```mermaid
flowchart LR
  Producer["Webhook Producer (Razorpay / Sandbox Checkout)"]
  Client["React + Vite Console (Vercel)"]
  API["Express API Server (Render: server/src/app.js)"]
  Worker["Retry Scheduler (5s Poll: retryScheduler.js)"]
  Delivery["Delivery Engine (4s Timeout: deliveryService.js)"]
  MockTarget["Mock Merchant Target (/api/simulator/mock-target)"]
  ExternalTarget["External Merchant Webhook Server"]
  Alerts["DLQ Alert Service (Nodemailer / Dry Run)"]

  subgraph MongoDB["MongoDB Atlas (vigil database)"]
    Users["users"]
    Endpoints["endpoints"]
    Events["webhookevents (7-day TTL)"]
    Attempts["deliveryattempts"]
  end

  Producer -- "POST /ingest/:slug (202 Accepted)" --> API
  Client <-- "HTTPS + HTTP-Only JWT Cookie (CORS)" --> API
  API --> Endpoints
  API --> Events
  API --> Users
  API -- "Async dispatch" --> Delivery
  Worker -- "Query status=RETRYING & nextRetryAt<=now" --> Events
  Worker --> Delivery
  Delivery --> Attempts
  Delivery --> Events
  Delivery -- "POST payload (4000ms AbortController)" --> MockTarget
  Delivery -- "POST payload (4000ms AbortController)" --> ExternalTarget
  Delivery -- "On DEAD_LETTER" --> Alerts
```

---

## 3. Webhook Lifecycle Sequence Diagram

```mermaid
sequenceDiagram
  autonumber
  participant P as Webhook Producer
  participant I as Ingest Controller (/ingest/:slug)
  participant DB as MongoDB Atlas
  participant D as deliveryService (4000ms timeout)
  participant T as Target URL (or Mock Target)
  participant R as retryScheduler (5s poll)
  participant A as alertService (Nodemailer)
  participant UI as Vigil Console (Operator)

  P->>I: POST /ingest/:slug + JSON + optional x-webhook-signature
  I->>DB: Endpoint.findOne({ slug, isActive: true })
  I->>I: verifyHmacSignature(req.rawBody, endpoint.secret)
  I->>DB: WebhookEvent.create({ status: "PENDING" })
  I-->>P: 202 Accepted { accepted: true, eventId, status: "PENDING" }

  I-)D: deliverWebhookEvent(eventId) [async background]
  D->>T: POST payload (x-vigil-event-id, x-vigil-attempt)

  alt 503 Service Unavailable (or Timeout > 4000ms)
    T-->>D: 503 Service Unavailable
    D->>DB: DeliveryAttempt.create({ attemptNumber: 1, httpStatus: 503 })
    D->>DB: WebhookEvent -> status: "RETRYING", nextRetryAt: now + delay
    loop Every 5 seconds
      R->>DB: Find RETRYING events with nextRetryAt <= now
      R->>D: deliverWebhookEvent(eventId)
    end
  else 400 Bad Request (Non-retryable client/schema bug)
    T-->>D: 400 Bad Request
    D->>DB: DeliveryAttempt.create({ httpStatus: 400 })
    D->>DB: WebhookEvent -> status: "DEAD_LETTER", nextRetryAt: null
    D->>A: sendDeadLetterAlert({ endpoint, event, reason })
  else 200 OK
    T-->>D: 200 OK
    D->>DB: DeliveryAttempt.create({ httpStatus: 200 })
    D->>DB: WebhookEvent -> status: "DELIVERED"
  end

  UI->>I: POST /api/events/:id/replay (authenticated cookie)
  I->>D: deliverWebhookEvent(eventId)
  D->>T: POST payload (Target now healthy)
  T-->>D: 200 OK
  D->>DB: WebhookEvent -> status: "DELIVERED"
  I-->>UI: 200 OK { event, attempt }
```

---

## 4. WebhookEvent State Machine

```mermaid
stateDiagram-v2
  [*] --> PENDING : POST /ingest/:slug (202 Accepted)

  PENDING --> DELIVERED : 2xx HTTP response
  PENDING --> RETRYING : 5xx / network / 4000ms timeout (attemptCount <= maxRetries)
  PENDING --> DEAD_LETTER : 4xx response (or maxRetries = 0)

  RETRYING --> DELIVERED : Retry receives 2xx
  RETRYING --> RETRYING : Retry receives 5xx / timeout (attemptCount <= maxRetries)
  RETRYING --> DEAD_LETTER : Retry receives 4xx OR attemptCount > maxRetries

  DEAD_LETTER --> DELIVERED : Manual Replay receives 2xx
  DEAD_LETTER --> RETRYING : Manual Replay receives 5xx & attemptCount <= maxRetries
  DEAD_LETTER --> DEAD_LETTER : Manual Replay fails permanently (4xx or retries exhausted)

  DELIVERED --> [*]
```

---

## 5. Scaling to 10,000 RPS (Architecture & Trade-Offs)

The current deployment runs cleanly on a single Node.js instance (`WEB_CONCURRENCY=1` on Render Free tier) backed by MongoDB Atlas. Scaling Vigil to **10,000 requests per second** requires four targeted architectural upgrades:

| Bottleneck in Single-Instance Design | 10,000 RPS Target Architecture | Engineering Trade-Off |
| :--- | :--- | :--- |
| Synchronous MongoDB write + in-process `deliverWebhookEvent()` inside `/ingest/:slug` | **Ultra-Thin Ingest + Message Broker:** Validate JSON + HMAC in `ingestController.js`, push raw payload to **Apache Kafka** or **Redis Streams**, and return `202 Accepted` immediately. | Introduces broker ops and eventual consistency (events appear in dashboard a few ms after ingest) in exchange for flat ingest latency under traffic spikes. |
| Single-process `setInterval` poller (`retryScheduler.js` every 5s) | **Stateless Horizontal Worker Pools:** Run multiple independent delivery worker containers consuming partitions/delayed queues behind a load balancer, using per-target circuit breakers. | Eliminates duplicate polling across instances and scales outbound delivery throughput linearly with worker count. |
| Single-cluster write contention & growing `webhookevents` collection | **Sharded MongoDB + 7-Day TTL:** Shard `webhookevents` by hashed/ranged `endpointId` (matching dashboard query keys) while keeping the `createdAt` TTL index (`expireAfterSeconds: 604800`). | Keeps hot working sets and compound indexes resident in RAM without unbounded disk growth. |
| Process-local `express-rate-limit` memory store | **Shared Redis Rate-Limit Store:** Back both `apiRateLimiter` (`/api/*`) and `ingestRateLimiter` (`/ingest/:slug`) with Redis (`rate-limit-redis`). | Ensures consistent rate limits across all load-balanced API replicas at sub-millisecond overhead. |
