import { Router } from 'express';
import {
  sendInterest,
  getReceivedInterests,
  getSentInterests,
  respondToInterest,
  getMatches,
  toggleShortlist,
  getShortlists,
  reportProfile,
  blockUser,
} from '../controllers/interestController.js';
import { authenticate, requireActiveMembership } from '../middlewares/auth.js';

const router = Router();

router.use(authenticate);

router.post('/', requireActiveMembership, sendInterest);
router.get('/received', getReceivedInterests);
router.get('/sent', getSentInterests);
router.put('/:id/respond', respondToInterest);
router.get('/matches', getMatches);
router.post('/shortlist', toggleShortlist);
router.get('/shortlist', getShortlists);
router.post('/report', reportProfile);
router.post('/block', blockUser);

export default router;
