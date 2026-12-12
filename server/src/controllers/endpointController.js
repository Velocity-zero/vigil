import crypto from 'node:crypto';
import mongoose from 'mongoose';
import DeliveryAttempt from '../models/DeliveryAttempt.js';
import Endpoint from '../models/Endpoint.js';
import WebhookEvent from '../models/WebhookEvent.js';

function generateEndpointSlug(name) {
  const baseSlug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'endpoint';

  const randomSuffix = crypto.randomBytes(2).toString('hex');
  return `${baseSlug}-${randomSuffix}`;
}

/**
 * Lists all webhook endpoints owned by the authenticated user (newest first).
 */
export async function listEndpoints(req, res, next) {
  try {
    const endpoints = await Endpoint.find({ userId: req.user.id }).sort({ createdAt: -1 });
    return res.status(200).json({ endpoints });
  } catch (error) {
    return next(error);
  }
}

/**
 * Creates a new webhook endpoint for the authenticated user.
 */
export async function createEndpoint(req, res, next) {
  try {
    const { name, targetUrl, slug, retryPolicy, alertEmail } = req.body;

    const endpoint = await Endpoint.create({
      userId: req.user.id,
      name,
      targetUrl,
      slug: slug || generateEndpointSlug(name),
      retryPolicy: retryPolicy || {},
      alertEmail: alertEmail || req.user.email,
    });

    return res.status(201).json({ endpoint });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'An endpoint with this slug already exists' });
    }
    return next(error);
  }
}

/**
 * Updates an owned webhook endpoint's configuration or active status.
 */
export async function updateEndpoint(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid endpoint ID' });
    }

    const endpoint = await Endpoint.findOne({ _id: id, userId: req.user.id });

    if (!endpoint) {
      return res.status(404).json({ error: 'Endpoint not found' });
    }

    const { name, targetUrl, retryPolicy, alertEmail, isActive } = req.body;

    if (name !== undefined) endpoint.name = name;
    if (targetUrl !== undefined) endpoint.targetUrl = targetUrl;
    if (alertEmail !== undefined) endpoint.alertEmail = alertEmail;
    if (isActive !== undefined) endpoint.isActive = isActive;

    if (retryPolicy !== undefined) {
      endpoint.retryPolicy = {
        ...endpoint.retryPolicy.toObject(),
        ...retryPolicy,
      };
    }

    await endpoint.save();
    return res.status(200).json({ endpoint });
  } catch (error) {
    return next(error);
  }
}

/**
 * Deletes a webhook endpoint owned by the authenticated user.
 */
export async function deleteEndpoint(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid endpoint ID' });
    }

    const deletedEndpoint = await Endpoint.findOneAndDelete({
      _id: id,
      userId: req.user.id,
    });

    if (!deletedEndpoint) {
      return res.status(404).json({ error: 'Endpoint not found' });
    }

    const eventIds = await WebhookEvent.find({ endpointId: deletedEndpoint._id }).distinct('_id');
    if (eventIds.length > 0) {
      await Promise.all([
        DeliveryAttempt.deleteMany({ eventId: { $in: eventIds } }),
        WebhookEvent.deleteMany({ endpointId: deletedEndpoint._id }),
      ]);
    }

    return res.status(200).json({
      message: 'Endpoint deleted successfully',
      id: deletedEndpoint._id,
    });
  } catch (error) {
    return next(error);
  }
}
