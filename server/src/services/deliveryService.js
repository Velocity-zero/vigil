import DeliveryAttempt from '../models/DeliveryAttempt.js';
import Endpoint from '../models/Endpoint.js';
import WebhookEvent from '../models/WebhookEvent.js';
import { sendDeadLetterAlert } from './alertService.js';

const DELIVERY_TIMEOUT_MS = 4000;
const MAX_RESPONSE_BODY_LENGTH = 500;

function calculateRetryDelaySeconds(retryPolicy, attemptCount) {
  const baseDelaySec = retryPolicy?.baseDelaySec ?? 10;
  const strategy = retryPolicy?.strategy ?? 'EXPONENTIAL';

  if (strategy === 'FIXED') {
    return baseDelaySec;
  }

  return baseDelaySec * Math.pow(3, Math.max(0, attemptCount - 1));
}

/**
 * Executes a single HTTP delivery attempt for a webhook event and updates its state.
 */
export async function deliverWebhookEvent(eventId) {
  const event = await WebhookEvent.findById(eventId);
  if (!event) {
    return null;
  }

  const endpoint = await Endpoint.findById(event.endpointId);
  if (!endpoint) {
    event.status = 'DEAD_LETTER';
    event.nextRetryAt = null;
    event.lastError = 'Parent endpoint not found';
    await event.save();
    return { event, attempt: null };
  }

  event.attemptCount += 1;

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), DELIVERY_TIMEOUT_MS);
  const startTime = Date.now();

  let httpStatus = null;
  let responseBody = '';
  let attemptError = null;

  try {
    const response = await fetch(endpoint.targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-vigil-event-id': event._id.toString(),
        'x-vigil-attempt': String(event.attemptCount),
      },
      body: JSON.stringify(event.payload ?? {}),
      signal: controller.signal,
    });

    httpStatus = response.status;
    const rawResponseText = await response.text();
    responseBody = rawResponseText.slice(0, MAX_RESPONSE_BODY_LENGTH);
  } catch (error) {
    attemptError =
      error.name === 'AbortError'
        ? `Request timed out after ${DELIVERY_TIMEOUT_MS}ms`
        : error.message || 'Network delivery failure';
  } finally {
    clearTimeout(timeoutHandle);
  }

  const latencyMs = Date.now() - startTime;

  const attempt = await DeliveryAttempt.create({
    eventId: event._id,
    attemptNumber: event.attemptCount,
    httpStatus,
    responseBody,
    latencyMs,
    error: attemptError,
  });

  if (httpStatus !== null && httpStatus >= 200 && httpStatus < 300) {
    event.status = 'DELIVERED';
    event.nextRetryAt = null;
    event.lastError = null;
    await event.save();
    return { event, attempt };
  }

  if (httpStatus !== null && httpStatus >= 400 && httpStatus < 500) {
    event.status = 'DEAD_LETTER';
    event.nextRetryAt = null;
    event.lastError = `HTTP ${httpStatus}`;
    await event.save();
    await sendDeadLetterAlert({ endpoint, event, reason: event.lastError });
    return { event, attempt };
  }

  const failureReason = httpStatus !== null ? `HTTP ${httpStatus}` : attemptError;
  const maxRetries = endpoint.retryPolicy?.maxRetries ?? 3;

  if (event.attemptCount <= maxRetries) {
    const delaySec = calculateRetryDelaySeconds(endpoint.retryPolicy, event.attemptCount);
    event.status = 'RETRYING';
    event.nextRetryAt = new Date(Date.now() + delaySec * 1000);
    event.lastError = failureReason;
    await event.save();
    return { event, attempt };
  }

  event.status = 'DEAD_LETTER';
  event.nextRetryAt = null;
  event.lastError = failureReason;
  await event.save();
  await sendDeadLetterAlert({ endpoint, event, reason: failureReason });

  return { event, attempt };
}
