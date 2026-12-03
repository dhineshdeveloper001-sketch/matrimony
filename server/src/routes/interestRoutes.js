import { Router } from 'express';
import {
  sendInterest,
  getReceivedInterests,
  getSentInterests,
  respondToInterest,
  cancelInterest,
  getMatches,
  toggleShortlist,
  getShortlists,
  reportProfile,
  blockUser,
} from '../controllers/interestController.js';
import { authenticate, requireActiveMembership } from '../middlewares/auth.js';

const router = Router();

router.use(authenticate, requireActiveMembership);

router.post('/', sendInterest);
router.get('/received', getReceivedInterests);
router.get('/sent', getSentInterests);
router.put('/:id/respond', respondToInterest);
router.put('/:id/cancel', cancelInterest);
router.get('/matches', getMatches);
router.post('/shortlist', toggleShortlist);
router.get('/shortlist', getShortlists);
router.post('/report', reportProfile);
router.post('/block', blockUser);

export default router;
