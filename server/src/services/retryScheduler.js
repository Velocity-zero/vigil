import WebhookEvent from '../models/WebhookEvent.js';
import { deliverWebhookEvent } from './deliveryService.js';

const POLL_INTERVAL_MS = 5000;
const BATCH_LIMIT = 20;

let schedulerIntervalId = null;
let isProcessing = false;

async function processDueRetries() {
  if (isProcessing) {
    return;
  }

  isProcessing = true;

  try {
    const dueEvents = await WebhookEvent.find({
      status: 'RETRYING',
      nextRetryAt: { $lte: new Date() },
    })
      .sort({ nextRetryAt: 1 })
      .limit(BATCH_LIMIT)
      .select('_id');

    for (const event of dueEvents) {
      try {
        await deliverWebhookEvent(event._id);
      } catch (error) {
        console.error(`[RetryScheduler] Failed to retry event ${event._id}:`, error);
      }
    }
  } catch (error) {
    console.error('[RetryScheduler] Error polling due retries:', error);
  } finally {
    isProcessing = false;
  }
}

/**
 * Starts the 5-second interval worker that processes scheduled webhook retries.
 */
export function startRetryScheduler() {
  if (schedulerIntervalId) {
    return;
  }

  schedulerIntervalId = setInterval(processDueRetries, POLL_INTERVAL_MS);
  console.log('[RetryScheduler] Started (polling every 5s)');
}

/**
 * Stops the background retry polling worker cleanly.
 */
export function stopRetryScheduler() {
  if (!schedulerIntervalId) {
    return;
  }

  clearInterval(schedulerIntervalId);
  schedulerIntervalId = null;
  console.log('[RetryScheduler] Stopped');
}
