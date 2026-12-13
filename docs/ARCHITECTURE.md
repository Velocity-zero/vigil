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

![Vigil — System Architecture](screenshots/architecture-system.png)

---

## 3. Webhook Lifecycle Sequence Diagram

![Vigil — Webhook Delivery & Replay Sequence](screenshots/architecture-sequence.png)

---

## 4. WebhookEvent State Machine

![Vigil — WebhookEvent State Machine](screenshots/architecture-state-machine.png)

---

## 5. Scaling to 10,000 RPS (Architecture & Trade-Offs)

The current deployment runs cleanly on a single Node.js instance (`WEB_CONCURRENCY=1` on Render Free tier) backed by MongoDB Atlas. Scaling Vigil to **10,000 requests per second** requires four targeted architectural upgrades:

| Bottleneck in Single-Instance Design | 10,000 RPS Target Architecture | Engineering Trade-Off |
| :--- | :--- | :--- |
| Synchronous MongoDB write + in-process `deliverWebhookEvent()` inside `/ingest/:slug` | **Ultra-Thin Ingest + Message Broker:** Validate JSON + HMAC in `ingestController.js`, push raw payload to **Apache Kafka** or **Redis Streams**, and return `202 Accepted` immediately. | Introduces broker ops and eventual consistency (events appear in dashboard a few ms after ingest) in exchange for flat ingest latency under traffic spikes. |
| Single-process `setInterval` poller (`retryScheduler.js` every 5s) | **Stateless Horizontal Worker Pools:** Run multiple independent delivery worker containers consuming partitions/delayed queues behind a load balancer, using per-target circuit breakers. | Eliminates duplicate polling across instances and scales outbound delivery throughput linearly with worker count. |
| Single-cluster write contention & growing `webhookevents` collection | **Sharded MongoDB + 7-Day TTL:** Shard `webhookevents` by hashed/ranged `endpointId` (matching dashboard query keys) while keeping the `createdAt` TTL index (`expireAfterSeconds: 604800`). | Keeps hot working sets and compound indexes resident in RAM without unbounded disk growth. |
| Process-local `express-rate-limit` memory store | **Shared Redis Rate-Limit Store:** Back both `apiRateLimiter` (`/api/*`) and `ingestRateLimiter` (`/ingest/:slug`) with Redis (`rate-limit-redis`). | Ensures consistent rate limits across all load-balanced API replicas at sub-millisecond overhead. |
