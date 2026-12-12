import { Router } from 'express';
import { z } from 'zod';
import {
  getCurrentUser,
  loginAsDemo,
  loginWithGoogle,
  logout,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();

const googleAuthSchema = z.object({
  credential: z.string().min(1, 'Google credential token is required'),
});

router.post('/google', validateRequest(googleAuthSchema), loginWithGoogle);
router.post('/demo', loginAsDemo);
router.get('/me', requireAuth, getCurrentUser);
router.post('/logout', logout);

export default router;
