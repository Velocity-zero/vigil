import { Router } from 'express';
import { z } from 'zod';
import {
  getSimulatorState,
  handleMockTarget,
  updateSimulatorMode,
} from '../controllers/simulatorController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();

const updateSimulatorSchema = z
  .object({
    mode: z.enum(['ONLINE', 'DOWN', 'RESTARTING', 'BAD_REQUEST', 'TIMEOUT']).optional(),
    subscriptionStatus: z.enum(['LOCKED', 'ACTIVE']).optional(),
    reset: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide mode, subscriptionStatus, or reset',
  });

router.get('/state', requireAuth, getSimulatorState);
router.patch(
  '/mode',
  requireAuth,
  validateRequest(updateSimulatorSchema),
  updateSimulatorMode
);
router.post('/mock-target', handleMockTarget);

export default router;
