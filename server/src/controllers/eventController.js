import mongoose from 'mongoose';
import DeliveryAttempt from '../models/DeliveryAttempt.js';
import Endpoint from '../models/Endpoint.js';
import WebhookEvent from '../models/WebhookEvent.js';
import { deliverWebhookEvent } from '../services/deliveryService.js';

const ALLOWED_EVENT_STATUSES = ['PENDING', 'DELIVERED', 'RETRYING', 'DEAD_LETTER'];

async function getUserEndpointIds(userId) {
  const endpoints = await Endpoint.find({ userId }).select('_id');
  return endpoints.map((endpoint) => endpoint._id);
}

/**
 * Returns aggregate delivery statistics across all endpoints owned by the authenticated user.
 */
export async function getEventStats(req, res, next) {
  try {
    const endpointIds = await getUserEndpointIds(req.user.id);

    if (endpointIds.length === 0) {
      return res.status(200).json({
        total: 0,
        delivered: 0,
        retrying: 0,
        deadLetter: 0,
        deliveryRate: 0,
      });
    }

    const baseFilter = { endpointId: { $in: endpointIds } };

    const [total, delivered, retrying, deadLetter] = await Promise.all([
      WebhookEvent.countDocuments(baseFilter),
      WebhookEvent.countDocuments({ ...baseFilter, status: 'DELIVERED' }),
      WebhookEvent.countDocuments({ ...baseFilter, status: 'RETRYING' }),
      WebhookEvent.countDocuments({ ...baseFilter, status: 'DEAD_LETTER' }),
    ]);

    const deliveryRate = total > 0 ? Number(((delivered / total) * 100).toFixed(1)) : 0;

    return res.status(200).json({
      total,
      delivered,
      retrying,
      deadLetter,
      deliveryRate,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Lists paginated webhook events for the user's endpoints with optional status and endpoint filters.
 */
export async function listEvents(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const { status, endpointId } = req.query;

    const userEndpointIds = await getUserEndpointIds(req.user.id);
    const filter = { endpointId: { $in: userEndpointIds } };

    if (status) {
      if (!ALLOWED_EVENT_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Invalid status filter' });
      }
      filter.status = status;
    }

    if (endpointId) {
      if (!mongoose.Types.ObjectId.isValid(endpointId)) {
        return res.status(400).json({ error: 'Invalid endpointId filter' });
      }
      const ownsEndpoint = userEndpointIds.some((id) => id.toString() === endpointId);
      if (!ownsEndpoint) {
        return res.status(200).json({
          events: [],
          pagination: { page, limit, total: 0, totalPages: 1 },
        });
      }
      filter.endpointId = endpointId;
    }

    const [events, total] = await Promise.all([
      WebhookEvent.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('endpointId', 'name slug targetUrl'),
      WebhookEvent.countDocuments(filter),
    ]);

    return res.status(200).json({
      events,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Returns a single webhook event along with its chronological delivery attempt log.
 */
export async function getEventDetails(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid event ID' });
    }

    const event = await WebhookEvent.findById(id).populate(
      'endpointId',
      'name slug targetUrl userId'
    );

    if (!event || event.endpointId?.userId?.toString() !== req.user.id) {
      return res.status(404).json({ error: 'Webhook event not found' });
    }

    const attempts = await DeliveryAttempt.find({ eventId: event._id }).sort({
      attemptNumber: 1,
    });

    return res.status(200).json({ event, attempts });
  } catch (error) {
    return next(error);
  }
}

/**
 * Triggers an immediate manual replay delivery for an owned webhook event.
 */
export async function replayEvent(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid event ID' });
    }

    const existingEvent = await WebhookEvent.findById(id).populate('endpointId', 'userId');

    if (!existingEvent || existingEvent.endpointId?.userId?.toString() !== req.user.id) {
      return res.status(404).json({ error: 'Webhook event not found' });
    }

    const deliveryResult = await deliverWebhookEvent(existingEvent._id);
    return res.status(200).json(deliveryResult);
  } catch (error) {
    return next(error);
  }
}
