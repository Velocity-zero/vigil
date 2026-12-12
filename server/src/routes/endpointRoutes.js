import { Router } from 'express';
import { z } from 'zod';
import {
  createEndpoint,
  deleteEndpoint,
  listEndpoints,
  updateEndpoint,
} from '../controllers/endpointController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();

const httpUrlSchema = z
  .string()
  .trim()
  .url('Target URL must be a valid URL')
  .refine(
    (url) => url.startsWith('http://') || url.startsWith('https://'),
    'Target URL must start with http:// or https://'
  );

const retryPolicySchema = z.object({
  strategy: z.enum(['EXPONENTIAL', 'FIXED']).optional(),
  maxRetries: z.number().int().min(0).max(10).optional(),
  baseDelaySec: z.number().int().min(5).max(300).optional(),
});

const createEndpointSchema = z.object({
  name: z.string().trim().min(1, 'Endpoint name is required').max(100),
  targetUrl: httpUrlSchema,
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
    .optional(),
  retryPolicy: retryPolicySchema.optional(),
  alertEmail: z.string().trim().email('Alert email must be valid').optional().or(z.literal('')),
});

const updateEndpointSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    targetUrl: httpUrlSchema.optional(),
    retryPolicy: retryPolicySchema.optional(),
    alertEmail: z.string().trim().email('Alert email must be valid').optional().or(z.literal('')),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

router.use(requireAuth);

router.get('/', listEndpoints);
router.post('/', validateRequest(createEndpointSchema), createEndpoint);
router.patch('/:id', validateRequest(updateEndpointSchema), updateEndpoint);
router.delete('/:id', deleteEndpoint);

export default router;
