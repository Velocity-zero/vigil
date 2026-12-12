import { Router } from 'express';
import {
  getEventDetails,
  getEventStats,
  listEvents,
  replayEvent,
} from '../controllers/eventController.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = Router();

router.use(requireAuth);

router.get('/stats', getEventStats);
router.get('/', listEvents);
router.get('/:id', getEventDetails);
router.post('/:id/replay', replayEvent);

export default router;
