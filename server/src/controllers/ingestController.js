import crypto from 'node:crypto';
import Endpoint from '../models/Endpoint.js';
import WebhookEvent from '../models/WebhookEvent.js';
import { deliverWebhookEvent } from '../services/deliveryService.js';

export function verifyHmacSignature({ secret, rawPayload, signatureHeader }) {
  const normalizedSignature = String(signatureHeader).replace(/^sha256=/i, '').trim();
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(rawPayload)
    .digest('hex');

  const incomingBuffer = Buffer.from(normalizedSignature, 'utf8');
  const expectedBuffer = Buffer.from(expectedSignature, 'utf8');

  if (incomingBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(incomingBuffer, expectedBuffer);
}

/**
 * Ingests an incoming webhook, verifies optional HMAC signature, persists it, and delivers asynchronously.
 */
export async function ingestWebhook(req, res, next) {
  try {
    const { slug } = req.params;
    const endpoint = await Endpoint.findOne({ slug, isActive: true });

    if (!endpoint) {
      return res.status(404).json({ error: 'Active webhook endpoint not found' });
    }

    const incomingSignature = req.headers['x-webhook-signature'];
    if (incomingSignature !== undefined) {
      const rawPayload = req.rawBody || JSON.stringify(req.body);
      const isValidSignature = verifyHmacSignature({
        secret: endpoint.secret,
        rawPayload,
        signatureHeader: incomingSignature,
      });

      if (!isValidSignature) {
        return res.status(401).json({ error: 'Invalid webhook signature' });
      }
    }

    const event = await WebhookEvent.create({
      endpointId: endpoint._id,
      headers: req.headers,
      payload: req.body,
      status: 'PENDING',
    });

    res.status(202).json({
      accepted: true,
      eventId: event._id,
      status: event.status,
    });

    deliverWebhookEvent(event._id).catch((error) => {
      console.error(`[Ingest] Background delivery error for event ${event._id}:`, error);
    });

    return undefined;
  } catch (error) {
    return next(error);
  }
}
