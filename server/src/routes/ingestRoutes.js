import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ingestWebhook } from '../controllers/ingestController.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();

const ingestRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.ip}:${req.params.slug}`,
  message: { error: 'Ingest rate limit exceeded. Please slow down.' },
});

const webhookPayloadSchema = z.union([
  z.record(z.string(), z.unknown()),
  z.array(z.unknown()),
]);

router.post(
  '/:slug',
  ingestRateLimiter,
  validateRequest(webhookPayloadSchema),
  ingestWebhook
);

export default router;
