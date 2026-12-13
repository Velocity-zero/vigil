import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { afterEach, describe, it, mock } from 'node:test';
import request from 'supertest';
import app from '../src/app.js';
import { verifyHmacSignature } from '../src/controllers/ingestController.js';
import Endpoint from '../src/models/Endpoint.js';
import { resolveConsoleUrl, sendDeadLetterAlert } from '../src/services/alertService.js';
import {
  calculateRetryDelaySeconds,
  classifyDeliveryOutcome,
} from '../src/services/deliveryService.js';

describe('Vigil API Integration & Unit Tests', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('GET /api/health returns 200 with status and ISO timestamp', async () => {
    const response = await request(app).get('/api/health');

    assert.equal(response.status, 200);
    assert.equal(response.body.status, 'ok');
    assert.ok(['connected', 'disconnected'].includes(response.body.database));
    assert.ok(!Number.isNaN(Date.parse(response.body.timestamp)));
  });

  it('GET /api/auth/me without vigil_token cookie returns 401 Unauthorized', async () => {
    const response = await request(app).get('/api/auth/me');

    assert.equal(response.status, 401);
    assert.equal(response.body.error, 'Authentication required');
  });

  it('POST /api/auth/google with empty body returns 400 Bad Request via Zod validateRequest', async () => {
    const response = await request(app).post('/api/auth/google').send({});

    assert.equal(response.status, 400);
    assert.equal(response.body.error, 'Validation failed');
    assert.ok(Array.isArray(response.body.details));
    assert.equal(response.body.details[0].field, 'credential');
  });

  it('POST /api/endpoints without auth cookie returns 401 Unauthorized', async () => {
    const response = await request(app)
      .post('/api/endpoints')
      .send({ name: 'Test', targetUrl: 'https://example.com/hook' });

    assert.equal(response.status, 401);
    assert.equal(response.body.error, 'Authentication required');
  });

  it('POST /ingest/non-existent-slug returns 404 when endpoint is not found', async () => {
    mock.method(Endpoint, 'findOne', async () => null);

    const response = await request(app)
      .post('/ingest/non-existent-slug')
      .send({ event: 'payment.captured', amount: 99900 });

    assert.equal(response.status, 404);
    assert.equal(response.body.error, 'Active webhook endpoint not found');
  });

  it('verifyHmacSignature validates sha256=hex, raw hex, and rejects tampered signatures', () => {
    const secret = 'test-signing-secret-hex';
    const rawPayload = Buffer.from(JSON.stringify({ orderId: 'ord_123' }), 'utf8');
    const validHex = crypto.createHmac('sha256', secret).update(rawPayload).digest('hex');

    assert.equal(
      verifyHmacSignature({ secret, rawPayload, signatureHeader: `sha256=${validHex}` }),
      true
    );
    assert.equal(
      verifyHmacSignature({ secret, rawPayload, signatureHeader: validHex }),
      true
    );
    assert.equal(
      verifyHmacSignature({ secret, rawPayload, signatureHeader: 'sha256=tampered' }),
      false
    );
    assert.equal(
      verifyHmacSignature({
        secret,
        rawPayload,
        signatureHeader: validHex.replace(/^./, validHex[0] === 'a' ? 'b' : 'a'),
      }),
      false
    );
  });

  it('calculateRetryDelaySeconds computes exponential (10s -> 30s -> 90s) and fixed (10s) backoff', () => {
    const exponentialPolicy = { strategy: 'EXPONENTIAL', baseDelaySec: 10, maxRetries: 3 };
    assert.equal(calculateRetryDelaySeconds(exponentialPolicy, 1), 10);
    assert.equal(calculateRetryDelaySeconds(exponentialPolicy, 2), 30);
    assert.equal(calculateRetryDelaySeconds(exponentialPolicy, 3), 90);

    const fixedPolicy = { strategy: 'FIXED', baseDelaySec: 10, maxRetries: 3 };
    assert.equal(calculateRetryDelaySeconds(fixedPolicy, 1), 10);
    assert.equal(calculateRetryDelaySeconds(fixedPolicy, 2), 10);
    assert.equal(calculateRetryDelaySeconds(fixedPolicy, 3), 10);
  });

  it('classifyDeliveryOutcome separates 2xx, 4xx (immediate DLQ), and 5xx/timeout retries', () => {
    const retryPolicy = { strategy: 'EXPONENTIAL', baseDelaySec: 10, maxRetries: 3 };
    const nowMs = 1_700_000_000_000;

    const delivered = classifyDeliveryOutcome({
      httpStatus: 200,
      attemptError: null,
      attemptCount: 1,
      retryPolicy,
      nowMs,
    });
    assert.equal(delivered.status, 'DELIVERED');
    assert.equal(delivered.shouldAlert, false);

    const clientError = classifyDeliveryOutcome({
      httpStatus: 400,
      attemptError: null,
      attemptCount: 1,
      retryPolicy,
      nowMs,
    });
    assert.equal(clientError.status, 'DEAD_LETTER');
    assert.equal(clientError.nextRetryAt, null);
    assert.equal(clientError.lastError, 'HTTP 400');
    assert.equal(clientError.shouldAlert, true);

    const serverErrorRetry = classifyDeliveryOutcome({
      httpStatus: 503,
      attemptError: null,
      attemptCount: 2,
      retryPolicy,
      nowMs,
    });
    assert.equal(serverErrorRetry.status, 'RETRYING');
    assert.equal(serverErrorRetry.nextRetryAt.getTime(), nowMs + 30_000);
    assert.equal(serverErrorRetry.shouldAlert, false);

    const timeoutExhausted = classifyDeliveryOutcome({
      httpStatus: null,
      attemptError: 'Request timed out after 4000ms',
      attemptCount: 4,
      retryPolicy,
      nowMs,
    });
    assert.equal(timeoutExhausted.status, 'DEAD_LETTER');
    assert.equal(timeoutExhausted.lastError, 'Request timed out after 4000ms');
    assert.equal(timeoutExhausted.shouldAlert, true);
  });

  it('resolveConsoleUrl prefers HTTPS production origin from comma-separated CLIENT_URL', () => {
    assert.equal(
      resolveConsoleUrl('http://localhost:5173,https://vigil-two-pink.vercel.app'),
      'https://vigil-two-pink.vercel.app'
    );
    assert.equal(resolveConsoleUrl('http://localhost:5173'), 'http://localhost:5173');
    assert.equal(resolveConsoleUrl(''), 'http://localhost:5173');
  });

  it('sendDeadLetterAlert uses Resend HTTPS API when RESEND_API_KEY is set and falls back cleanly on errors', async () => {
    const prevEnv = {
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
      ALERT_EMAIL_USER: process.env.ALERT_EMAIL_USER,
      ALERT_EMAIL_PASS: process.env.ALERT_EMAIL_PASS,
      CLIENT_URL: process.env.CLIENT_URL,
    };

    try {
      delete process.env.RESEND_API_KEY;
      delete process.env.ALERT_EMAIL_USER;
      delete process.env.ALERT_EMAIL_PASS;

      const dryRunResult = await sendDeadLetterAlert({
        endpoint: { name: 'Demo', slug: 'demo-1', targetUrl: 'https://example.com', alertEmail: 'ops@example.com' },
        event: { _id: 'evt_dry', attemptCount: 1 },
        reason: 'HTTP 400',
      });
      assert.deepEqual(dryRunResult, { transport: 'dry-run', sent: false });

      process.env.RESEND_API_KEY = 're_test_key_123';
      process.env.CLIENT_URL = 'http://localhost:5173,https://vigil-two-pink.vercel.app';

      let capturedUrl = '';
      let capturedHeaders = {};
      let capturedBody = null;

      mock.method(globalThis, 'fetch', async (url, options) => {
        capturedUrl = url;
        capturedHeaders = options.headers;
        capturedBody = JSON.parse(options.body);
        return { ok: true, status: 200, text: async () => '{"id":"email_123"}' };
      });

      const resendResult = await sendDeadLetterAlert({
        endpoint: {
          name: 'Razorpay Payments',
          slug: 'razorpay-1',
          targetUrl: 'https://vigil-api-gtfd.onrender.com/api/simulator/mock-target',
          alertEmail: 'ops@example.com',
        },
        event: { _id: 'evt_resend_1', attemptCount: 1 },
        reason: 'HTTP 400',
      });

      assert.deepEqual(resendResult, { transport: 'resend', sent: true });
      assert.equal(capturedUrl, 'https://api.resend.com/emails');
      assert.equal(capturedHeaders.Authorization, 'Bearer re_test_key_123');
      assert.deepEqual(capturedBody.to, ['ops@example.com']);
      assert.ok(capturedBody.text.includes('https://vigil-two-pink.vercel.app'));

      mock.restoreAll();
      mock.method(globalThis, 'fetch', async () => ({
        ok: false,
        status: 500,
        text: async () => 'upstream error',
      }));

      const failedResult = await sendDeadLetterAlert({
        endpoint: { name: 'Razorpay', slug: 'razorpay-1', targetUrl: 'https://example.com', alertEmail: 'ops@example.com' },
        event: { _id: 'evt_resend_fail', attemptCount: 1 },
        reason: 'HTTP 400',
      });
      assert.deepEqual(failedResult, { transport: 'resend', sent: false });
    } finally {
      for (const [key, value] of Object.entries(prevEnv)) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
    }
  });
});
